// Store-ul aplicației (Zustand). O singură sursă de adevăr pentru date (db) și
// pentru starea interfeței (ce view e activ, ce notiță e deschisă etc.).
// `persist` salvează automat în localStorage doar ce trebuie păstrat între sesiuni.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { loadDb, readAll, saveDiff } from '../data/db'
import { defaultLang, setLang as i18nSetLang, t } from '../i18n'
import { configured as authConfigured, startAuth } from '../lib/auth'
import { mergeDb } from '../lib/backup'
import { parseHash, toHash } from '../lib/route'
import { canMove, findByTitle, nbById, notesFor, removeNotebook, sorted } from '../lib/notes'
import { uid } from '../lib/text'
import type { Db, Lang, Mode, Note, Pane, Sort, Theme, View } from '../types'

export type Toast = { id: number; msg: string; actionLabel?: string; action?: () => void }

type State = Db & {
  ready: boolean
  rev: number // crește la schimbări venite din afara editorului (import), ca editorul să-și reîncarce conținutul
  view: View
  noteId: string | null
  sort: Sort
  mode: Mode
  pane: Pane
  theme: Theme
  lang: Lang
  collapsed: string[] // id-urile carnetelor pliate în sidebar
  saving: boolean // „Se salvează…” în bara de jos a editorului
  paletteOpen: boolean
  graphOpen: boolean
  toast: Toast | null
  renamingNb: string | null // carnetul al cărui nume se editează acum în antetul listei
  account: string | null // emailul contului conectat; sesiunea o păstrează supabase-js, nu persist
}

type Actions = {
  setView: (v: View) => void
  openNote: (id: string) => void
  openByTitle: (title: string) => void
  newNote: (title?: string) => Note
  updateNote: (id: string, patch: Partial<Omit<Note, 'id'>>) => void
  importBackup: (incoming: Db) => void
  trashNote: (id: string) => void
  restoreNote: (id: string) => void
  deleteNote: (id: string) => void
  addNotebook: (parent: string | null) => string
  renameNotebook: (id: string, name: string) => void
  moveNotebook: (id: string, parent: string | null) => void
  deleteNotebook: (id: string) => void
  setRenamingNb: (id: string | null) => void
  setSort: (s: Sort) => void
  setMode: (m: Mode) => void
  setPane: (p: Pane) => void
  setLang: (l: Lang) => void
  setSaving: (b: boolean) => void
  setPaletteOpen: (b: boolean) => void
  setGraphOpen: (b: boolean) => void
  toggleTheme: () => void
  toggleCollapsed: (nbId: string) => void
  showToast: (msg: string, actionLabel?: string, action?: () => void) => void
  hideToast: () => void
}

export type MiezStore = State & Actions

const firstId = (s: Db & Pick<State, 'sort'>, view: View) => sorted(notesFor(s, view), s.sort, view)[0]?.id ?? null

// Date din versiunea 0 (totul în localStorage). Dacă o migrare anterioară s-a întrerupt, copia e în LEGACY_KEY.
const LEGACY_KEY = 'miez.v0-data'
const readLegacy = (): Db | null => {
  try { return JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null') as Db | null } catch { return null }
}
let legacy: Db | null = readLegacy()
const systemTheme: Theme = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

export const useMiez = create<MiezStore>()(
  persist(
    (set, get) => ({
      notebooks: [],
      notes: [],
      ready: false,
      rev: 0,
      view: 'all',
      noteId: null,
      sort: 'updated',
      mode: 'visual',
      pane: 'list',
      theme: systemTheme,
      lang: defaultLang(),
      collapsed: [],
      saving: false,
      paletteOpen: false,
      graphOpen: false,
      toast: null,
      renamingNb: null,
      account: null,

      // Schimbă lista; dacă notița curentă nu mai e în ea, o deschide pe prima.
      setView: view => {
        const s = get()
        const inView = notesFor(s, view).some(n => n.id === s.noteId)
        set({ view, noteId: inView ? s.noteId : firstId(s, view), pane: 'list' })
      },

      openNote: id => {
        const s = get()
        const n = s.notes.find(x => x.id === id)
        if (!n || n.deleted) return
        const view = notesFor(s, s.view).includes(n) ? s.view : n.trashed ? 'trash' : 'all'
        set({ noteId: id, view, pane: 'editor' })
      },

      // Click pe [[Titlu]]: deschide notița sau o creează dacă nu există.
      openByTitle: title => {
        const n = findByTitle(get(), title)
        if (n) get().openNote(n.id)
        else { get().newNote(title); get().showToast(t.toast.noteCreated(title)) }
      },

      // Notița nouă moștenește contextul: carnetul, tagul sau Favorite din view-ul curent.
      newNote: (title = '') => {
        const { view } = get()
        const now = Date.now()
        const n: Note = {
          id: uid(), title, body: '',
          nb: view.startsWith('nb:') ? view.slice(3) : 'inbox',
          tags: view.startsWith('tag:') ? [view.slice(4)] : [],
          fav: view === 'fav', pinned: false, trashed: false, created: now, updated: now,
        }
        set(s => ({ notes: [n, ...s.notes], noteId: n.id, mode: 'visual', pane: 'editor', view: view === 'trash' ? 'inbox' : view }))
        // după randare, cursorul merge în titlu ca să poată fi scris imediat
        if (!title) requestAnimationFrame(() => document.getElementById('titleInput')?.focus())
        return n
      },

      // Orice modificare actualizează `updated`; persist o scrie imediat în localStorage.
      updateNote: (id, patch) =>
        set(s => ({ notes: s.notes.map(n => (n.id === id ? { ...n, ...patch, updated: Date.now() } : n)) })),

      importBackup: incoming => {
        const { db, added, updated } = mergeDb(get(), incoming)
        set(s => ({ notes: db.notes, notebooks: db.notebooks, rev: s.rev + 1 }))
        get().showToast(t.toast.imported(added, updated))
      },

      // Mută în coș și selectează vecina din listă; toast-ul oferă „Anulează”.
      trashNote: id => {
        const s = get()
        const list = sorted(notesFor(s, s.view), s.sort, s.view)
        const idx = list.findIndex(n => n.id === id)
        const rest = list.filter(n => n.id !== id)
        s.updateNote(id, { trashed: true })
        set({ noteId: (rest[idx] || rest[idx - 1])?.id ?? null, pane: 'list' })
        s.showToast(t.toast.movedToTrash, t.toast.undo, () => {
          get().updateNote(id, { trashed: false })
          set({ noteId: id })
        })
      },

      restoreNote: id => {
        get().updateNote(id, { trashed: false })
        set({ view: 'all', noteId: id })
        get().showToast(t.toast.restored)
      },

      deleteNote: id => {
        // tombstone, nu ștergere: altfel un backup vechi ar readuce notița la import (D14); conținutul nu se păstrează
        get().updateNote(id, { deleted: Date.now(), title: '', body: '', tags: [] })
        const s = get()
        set({ noteId: firstId(s, s.view) })
        s.showToast(t.toast.deleted)
      },

      // Carnet nou cu nume implicit; antetul listei pornește direct redenumirea.
      addNotebook: parent => {
        const id = uid()
        set(s => ({
          notebooks: [...s.notebooks, { id, name: t.nav.newNotebookName, parent }],
          collapsed: s.collapsed.filter(x => x !== parent),
        }))
        get().setView(`nb:${id}`)
        set({ renamingNb: id })
        return id
      },

      renameNotebook: (id, name) => {
        const clean = name.trim()
        if (clean) set(s => ({ notebooks: s.notebooks.map(b => (b.id === id ? { ...b, name: clean } : b)) }))
      },

      moveNotebook: (id, parent) => {
        if (!canMove(get(), id, parent)) return get().showToast(t.toast.cantMoveInside)
        set(s => ({ notebooks: s.notebooks.map(b => (b.id === id ? { ...b, parent } : b)) }))
      },

      // Notițele ajung în Inbox; „Anulează” pune înapoi listele de dinainte (doar ce s-a schimbat, după id).
      deleteNotebook: id => {
        const s = get()
        const name = nbById(s, id)?.name ?? ''
        const before = { notebooks: s.notebooks, notes: s.notes }
        const next = removeNotebook(s, id)
        const movedIds = new Set(next.notes.filter((n, i) => n !== s.notes[i]).map(n => n.id))
        set(next)
        get().setView('inbox')
        get().showToast(t.toast.notebookDeleted(name), t.toast.undo, () => {
          const oldNote = new Map(before.notes.filter(n => movedIds.has(n.id)).map(n => [n.id, n]))
          const removed = before.notebooks.filter(b => !get().notebooks.some(x => x.id === b.id))
          set(cur => ({
            notebooks: [...cur.notebooks, ...removed],
            notes: cur.notes.map(n => (oldNote.has(n.id) && n.nb === 'inbox' ? { ...n, nb: oldNote.get(n.id)!.nb } : n)),
          }))
          get().setView(`nb:${id}`)
        })
      },

      setRenamingNb: renamingNb => set({ renamingNb }),
      setSort: sort => set({ sort }),
      setMode: mode => set({ mode }),
      setPane: pane => set({ pane }),
      setLang: lang => {
        i18nSetLang(lang)
        set({ lang })
      },
      setSaving: saving => set({ saving }),
      setPaletteOpen: paletteOpen => set({ paletteOpen }),
      setGraphOpen: graphOpen => set({ graphOpen }),
      toggleTheme: () => set(s => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      toggleCollapsed: id =>
        set(s => ({ collapsed: s.collapsed.includes(id) ? s.collapsed.filter(x => x !== id) : [...s.collapsed, id] })),
      showToast: (msg, actionLabel, action) => set({ toast: { id: Date.now(), msg, actionLabel, action } }),
      hideToast: () => set({ toast: null }),
    }),
    {
      name: 'miez.v1',
      version: 1,
      migrate: (persisted, version) => {
        let state: Partial<MiezStore> = typeof persisted === 'object' && persisted !== null
          ? persisted as Partial<MiezStore>
          : {}
        if (version === 0) {
          if (Array.isArray(state.notes) && Array.isArray(state.notebooks)) {
            legacy = { notes: state.notes, notebooks: state.notebooks }
            // persist rescrie `miez.v1` fără notițe imediat după migrare; păstrăm o copie până confirmă Dexie scrierea.
            localStorage.setItem(LEGACY_KEY, JSON.stringify(legacy))
          }
          const { notes: _notes, notebooks: _notebooks, ...withoutData } = state
          state = withoutData
        }
        return {
          ...state,
          sort: state.sort ?? 'updated',
          theme: state.theme ?? systemTheme,
          lang: state.lang ?? defaultLang(),
          collapsed: state.collapsed ?? [],
        }
      },
      // Doar preferințele; starea efemeră (toast, palette, pane) nu se salvează.
      partialize: s => ({ sort: s.sort, theme: s.theme, lang: s.lang, collapsed: s.collapsed }),
      onRehydrateStorage: () => state => {
        if (state) i18nSetLang(state.lang ?? defaultLang())
      },
    },
  ),
)

i18nSetLang(useMiez.getState().lang)

// Subscriber-ul centralizează scrierea în IndexedDB pentru toate acțiunile care schimbă datele.
// După fiecare scriere, celelalte tab-uri primesc un semnal pe BroadcastChannel și recitesc datele (D17).
// shortcut: fiecare salvare face celelalte tab-uri să recitească tot din DB; dacă devine lent, trimitem doar diff-ul.
let remote = false // datele vin din alt tab: nu le rescriem și nu retrimitem semnalul (altfel buclă)
const startSync = () => {
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('miez') : null
  if (channel) channel.onmessage = () => {
    readAll().then(data => {
      const s = useMiez.getState()
      const view = s.view.startsWith('nb:') && !nbById(data, s.view.slice(3)) ? 'all' : s.view
      const cur = data.notes.find(n => n.id === s.noteId && !n.deleted)
      const old = s.notes.find(n => n.id === s.noteId)
      remote = true
      useMiez.setState({
        ...data, view,
        noteId: cur ? cur.id : firstId({ ...data, sort: s.sort }, view),
        rev: cur && old && cur.updated !== old.updated ? s.rev + 1 : s.rev,
      })
      remote = false
    }).catch(error => console.error(error))
  }
  useMiez.subscribe((s, prev) => {
    if (remote) return
    if (s.notes !== prev.notes || s.notebooks !== prev.notebooks) {
      saveDiff(prev, s).then(() => channel?.postMessage('changed')).catch(error => {
        useMiez.getState().showToast(t.toast.saveFailed)
        console.error(error)
      })
    }
  })
}

// URL ↔ store: notița/view-ul din hash se deschid; orice schimbare de notiță/view intră în istoric (Back/Forward).
let applying = false
const applyHash = () => {
  const { view, noteId } = parseHash(location.hash)
  const s = useMiez.getState()
  applying = true
  if (view && (!view.startsWith('nb:') || nbById(s, view.slice(3)))) s.setView(view)
  if (noteId && s.notes.some(n => n.id === noteId)) s.openNote(noteId)
  applying = false
  // hash-ul poate fi incomplet sau greșit: îl corectăm fără intrare nouă în istoric
  const { view: v, noteId: id } = useMiez.getState()
  history.replaceState(null, '', toHash(v, id))
}

const startRouter = () => {
  applyHash()
  // pushState/replaceState nu declanșează `hashchange`, deci nu se face buclă
  addEventListener('hashchange', applyHash)
  useMiez.subscribe(s => {
    const hash = toHash(s.view, s.noteId)
    if (!applying && hash !== location.hash) history.pushState(null, '', hash)
  })
}

loadDb(legacy).then(data => {
  useMiez.setState(s => ({ ...data, ready: true, noteId: firstId({ ...s, ...data }, s.view) }))
  legacy = null
  localStorage.removeItem(LEGACY_KEY)
  startSync()
  startRouter()
}).catch(error => {
  useMiez.getState().showToast(t.toast.loadFailed)
  console.error(error)
})

// Contul e opțional (7.5): fără chei Supabase nu se încarcă nimic.
if (authConfigured) startAuth(account => useMiez.setState({ account })).catch(error => console.error(error))

/** Notița deschisă acum (sau null). */
export const useCurrentNote = () => useMiez(s => s.notes.find(n => n.id === s.noteId) ?? null)
