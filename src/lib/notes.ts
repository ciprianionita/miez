// Funcții pure peste date: primesc `db`, întorc rezultate. Nu știu nimic de React,
// deci se testează ușor (vezi notes.test.ts) și pot fi refolosite cu Dexie mai târziu.
import type { Db, Note, Sort, View } from '../types'
import { locale, t } from '../i18n'
import { norm } from './text'

const DAY = 864e5

export const live = (db: Db) => db.notes.filter(n => !n.trashed && !n.deleted)
export const nbById = (db: Db, id: string | null) => db.notebooks.find(b => b.id === id)
// sortate după nume: IndexedDB le întoarce după id, deci ordinea de inserare nu se păstrează
export const children = (db: Db, id: string | null) =>
  db.notebooks.filter(b => b.parent === id).sort((a, b) => a.name.localeCompare(b.name, locale()))
export const descIds = (db: Db, id: string): string[] => [id, ...children(db, id).flatMap(c => descIds(db, c.id))]

/** ['Work', 'Proiecte'] — calea unui carnet, de la rădăcină */
export function nbPath(db: Db, id: string) {
  const out: string[] = []
  for (let b = nbById(db, id); b; b = nbById(db, b.parent)) out.unshift(b.name)
  return out.length ? out : [t.nav.inbox]
}

/** [['important', 1], ['work', 3]] — tagurile notițelor active, sortate */
export function allTags(db: Db): [string, number][] {
  const m = new Map<string, number>()
  live(db).forEach(n => n.tags.forEach(t => m.set(t, (m.get(t) || 0) + 1)))
  return [...m].sort((a, b) => a[0].localeCompare(b[0], locale()))
}

export function notesFor(db: Db, view: View): Note[] {
  if (view === 'trash') return db.notes.filter(n => n.trashed && !n.deleted)
  const l = live(db)
  if (view === 'inbox') return l.filter(n => n.nb === 'inbox')
  if (view === 'fav') return l.filter(n => n.fav)
  if (view === 'recent') return l.filter(n => Date.now() - n.updated < 7 * DAY)
  if (view.startsWith('nb:')) { const ids = descIds(db, view.slice(3)); return l.filter(n => ids.includes(n.nb)) }
  if (view.startsWith('tag:')) { const t = view.slice(4); return l.filter(n => n.tags.includes(t)) }
  return l
}

export function viewTitle(db: Db, view: View) {
  const fixed: Record<string, string> = {
    all: t.nav.all,
    inbox: t.nav.inbox,
    fav: t.nav.fav,
    recent: t.nav.recent,
    trash: t.nav.trash,
  }
  if (fixed[view]) return fixed[view]
  return view.startsWith('nb:') ? nbById(db, view.slice(3))?.name || t.nav.notebook : '#' + view.slice(4)
}

/** Notițele fixate (pinned) stau sus, cu excepția Coșului și a Recentelor. */
export function sorted(list: Note[], sort: Sort, view: View) {
  const title = (n: Note) => n.title || t.list.untitled
  const cmp = sort === 'title' ? (a: Note, b: Note) => title(a).localeCompare(title(b), locale())
    : sort === 'created' ? (a: Note, b: Note) => b.created - a.created
    : (a: Note, b: Note) => b.updated - a.updated
  const pins = view !== 'trash' && view !== 'recent'
  return [...list].sort((a, b) => (pins ? +b.pinned - +a.pinned : 0) || cmp(a, b))
}

/** Notițele active care conțin [[Titlul]] notiței date (fără diacritice/majuscule). */
export function backlinks(db: Db, note: Note) {
  if (!note.title) return []
  const needle = `[[${norm(note.title)}]]`
  return live(db).filter(o => o.id !== note.id && norm(o.body).includes(needle))
}

export const findByTitle = (db: Db, title: string) => live(db).find(n => norm(n.title) === norm(title))

/** Șterge carnetul și sub-carnetele; notițele lor ajung în Inbox (fără să schimbe `updated`). */
export function removeNotebook(db: Db, id: string): Db {
  const ids = descIds(db, id)
  return {
    notebooks: db.notebooks.filter(b => !ids.includes(b.id)),
    notes: db.notes.map(n => (ids.includes(n.nb) ? { ...n, nb: 'inbox' } : n)),
  }
}

/** Un carnet nu poate fi mutat în el însuși sau într-un descendent (ar crea un ciclu). */
export const canMove = (db: Db, id: string, parent: string | null) => parent === null || !descIds(db, id).includes(parent)
