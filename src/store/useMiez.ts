// Store-ul aplicației (Zustand). O singură sursă de adevăr pentru date (db) și
// pentru starea interfeței (ce view e activ, ce notiță e deschisă etc.).
// `persist` salvează automat în localStorage doar ce trebuie păstrat între sesiuni.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { loadDb, saveDiff } from '../data/db'
import { defaultLang, setLang as i18nSetLang, t } from '../i18n'
import { mergeDb } from '../lib/backup'
import { findByTitle, notesFor, sorted } from '../lib/notes'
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
  toast: Toast | null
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
  setSort: (s: Sort) => void
  setMode: (m: Mode) => void
  setPane: (p: Pane) => void
  setLang: (l: Lang) => void
  setSaving: (b: boolean) => void
  setPaletteOpen: (b: boolean) => void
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
      toast: null,

      // Schimbă lista; dacă notița curentă nu mai e în ea, o deschide pe prima.
      setView: view => {
        const s = get()
        const inView = notesFor(s, view).some(n => n.id === s.noteId)
        set({ view, noteId: inView ? s.noteId : firstId(s, view), pane: 'list' })
      },

      openNote: id => {
        const s = get()
        const n = s.notes.find(x => x.id === id)
        if (!n) return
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
        set(s => ({ notes: s.notes.filter(n => n.id !== id) }))
        const s = get()
        set({ noteId: firstId(s, s.view) })
        s.showToast(t.toast.deleted)
      },

      setSort: sort => set({ sort }),
      setMode: mode => set({ mode }),
      setPane: pane => set({ pane }),
      setLang: lang => {
        i18nSetLang(lang)
        set({ lang })
      },
      setSaving: saving => set({ saving }),
      setPaletteOpen: paletteOpen => set({ paletteOpen }),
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
const startSync = () => {
  useMiez.subscribe((s, prev) => {
    if (s.notes !== prev.notes || s.notebooks !== prev.notebooks) {
      saveDiff(prev, s).catch(error => {
        useMiez.getState().showToast(t.toast.saveFailed)
        console.error(error)
      })
    }
  })
}

loadDb(legacy).then(data => {
  useMiez.setState(s => ({ ...data, ready: true, noteId: firstId({ ...s, ...data }, s.view) }))
  legacy = null
  localStorage.removeItem(LEGACY_KEY)
  startSync()
}).catch(error => {
  useMiez.getState().showToast(t.toast.loadFailed)
  console.error(error)
})

/** Notița deschisă acum (sau null). */
export const useCurrentNote = () => useMiez(s => s.notes.find(n => n.id === s.noteId) ?? null)
