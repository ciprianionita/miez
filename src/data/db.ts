import Dexie, { type Table } from 'dexie'
import { seed } from './seed'
import type { Db, Note, Notebook } from '../types'
import { lang } from '../i18n'

class MiezDb extends Dexie {
  notes!: Table<Note, string>
  notebooks!: Table<Notebook, string>

  constructor() {
    super('miez')
    this.version(1).stores({ notes: 'id, nb, updated, trashed', notebooks: 'id, parent' })
    this.version(2).stores({ notes: 'id, nb, updated, trashed, deleted', notebooks: 'id, parent' }) // tombstones (7.4)
  }
}

export const db = new MiezDb()

export async function loadDb(legacy: Db | null): Promise<Db> {
  const [noteCount, notebookCount] = await Promise.all([db.notes.count(), db.notebooks.count()])

  if (noteCount === 0 && notebookCount === 0) {
    const data = legacy ?? seed(lang)
    await db.transaction('rw', db.notes, db.notebooks, async () => {
      await db.notes.bulkPut(data.notes)
      await db.notebooks.bulkPut(data.notebooks)
    })
    return data
  }

  return readAll()
}

export async function readAll(): Promise<Db> {
  const [notebooks, notes] = await Promise.all([db.notebooks.toArray(), db.notes.toArray()])
  return { notebooks, notes }
}

export async function saveDiff(prev: Db, next: Db): Promise<void> {
  if (prev.notes === next.notes && prev.notebooks === next.notebooks) return

  // Store-ul e imutabil: un obiect neschimbat păstrează aceeași referință, deci comparăm referințe, nu conținut.
  const diff = <T extends { id: string }>(a: T[], b: T[]) => {
    const old = new Set(a), ids = new Set(b.map(x => x.id))
    return { put: b.filter(x => !old.has(x)), del: a.filter(x => !ids.has(x.id)).map(x => x.id) }
  }
  const { put: notesToPut, del: noteIdsToDelete } = diff(prev.notes, next.notes)
  const { put: notebooksToPut, del: notebookIdsToDelete } = diff(prev.notebooks, next.notebooks)

  if (!notesToPut.length && !noteIdsToDelete.length && !notebooksToPut.length && !notebookIdsToDelete.length) return

  await db.transaction('rw', db.notes, db.notebooks, async () => {
    if (notesToPut.length) await db.notes.bulkPut(notesToPut)
    if (noteIdsToDelete.length) await db.notes.bulkDelete(noteIdsToDelete)
    if (notebooksToPut.length) await db.notebooks.bulkPut(notebooksToPut)
    if (notebookIdsToDelete.length) await db.notebooks.bulkDelete(notebookIdsToDelete)
  })
}
