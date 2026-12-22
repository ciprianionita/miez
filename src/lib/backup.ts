import type { Db, Note, Notebook } from '../types'
import { locale, t } from '../i18n'
import { live, nbPath } from './notes'
import { countLabel, uid } from './text'

export type Backup = { app: 'miez'; version: 1; exportedAt: string; notebooks: Notebook[]; notes: Note[] }

export function noteToMarkdown(note: Note): string {
  return note.title ? `# ${note.title}\n\n${note.body}\n` : `${note.body}\n`
}

// Un fișier .md devine o notiță în Inbox; titlul vine din primul `# ` (formatul lui noteToMarkdown) sau din numele fișierului.
export function markdownToNote(fileName: string, text: string, now: number): Note {
  const md = text.replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---(\n|$)/, '') // fără frontmatter YAML (Obsidian)
  const heading = md.match(/^\n*# (.+)(\n|$)/)
  return {
    id: uid(),
    title: heading ? heading[1].trim() : fileName.replace(/\.(md|markdown)$/i, ''),
    body: (heading ? md.slice(heading[0].length) : md).replace(/^\n+|\s+$/g, ''),
    nb: 'inbox', tags: [], fav: false, pinned: false, trashed: false, created: now, updated: now,
  }
}

export function noteFileName(note: Note): string {
  const title = Array.from(note.title)
    .filter(character => {
      const code = character.charCodeAt(0)
      return !'/\\:*?"<>|'.includes(character) && !(code <= 0x1f || (code >= 0x7f && code <= 0x9f))
    })
    .slice(0, 80)
    .join('')
    .trim()
  return `${title || t.export.noteFileFallback}.md`
}

export function makeBackup(db: Db, now: Date): Backup {
  return {
    app: 'miez',
    version: 1,
    exportedAt: now.toISOString(),
    notebooks: db.notebooks.map(notebook => ({ ...notebook })),
    notes: db.notes.map(note => ({ ...note, tags: [...note.tags] })),
  }
}

function ymd(now: Date): string {
  const year = String(now.getFullYear()).padStart(4, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function backupFileName(now: Date): string {
  return t.export.backupFileName(ymd(now))
}

export function allNotesFileName(now: Date): string {
  return t.export.allNotesFileName(ymd(now))
}

export function allNotesToMarkdown(db: Db, now: Date): string {
  const notes = live(db).sort((a, b) => {
    const pathOrder = nbPath(db, a.nb).join(' / ').localeCompare(nbPath(db, b.nb).join(' / '), locale())
    return pathOrder || a.title.localeCompare(b.title, locale())
  })
  const header = `${t.export.markdownTitle(now.toLocaleDateString(locale()))}\n${countLabel(notes.length)}\n`
  if (!notes.length) return header

  const content = notes.map(note => {
    const path = nbPath(db, note.nb).join(' / ')
    const tags = note.tags.length ? ` · ${t.export.tags(note.tags.map(tag => `#${tag}`).join(' '))}` : ''
    const metadata = `> ${t.export.notebook(path)}${tags} · ${t.export.modified(new Date(note.updated).toLocaleDateString(locale()))}`
    return `# ${note.title || t.export.untitled}\n${metadata}\n\n${note.body}`
  }).join('\n\n---\n\n') // rând gol înainte: `text\n---` ar transforma textul în titlu (setext)

  return `${header}\n---\n\n${content}\n`.replace(/\n+$/, '\n')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNote(value: unknown): value is Note {
  if (!isRecord(value)) return false
  return typeof value.id === 'string' && value.id.length > 0
    && typeof value.title === 'string'
    && typeof value.nb === 'string'
    && typeof value.body === 'string'
    && Array.isArray(value.tags) && value.tags.every(tag => typeof tag === 'string')
    && typeof value.fav === 'boolean'
    && typeof value.pinned === 'boolean'
    && typeof value.trashed === 'boolean'
    && typeof value.created === 'number' && Number.isFinite(value.created)
    && typeof value.updated === 'number' && Number.isFinite(value.updated)
    && (value.deleted === undefined || (typeof value.deleted === 'number' && Number.isFinite(value.deleted)))
}

function isNotebook(value: unknown): value is Notebook {
  if (!isRecord(value)) return false
  return typeof value.id === 'string' && value.id.length > 0
    && typeof value.name === 'string'
    && (typeof value.parent === 'string' || value.parent === null)
}

export function parseBackup(text: string): Db {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error(t.backup.invalidJson)
  }

  if (!isRecord(value) || value.app !== 'miez') {
    throw new Error(t.backup.invalidBackup)
  }
  if (value.version !== 1) {
    throw new Error(t.backup.unknownVersion)
  }
  if (!Array.isArray(value.notebooks) || !Array.isArray(value.notes)) {
    throw new Error(t.backup.invalidBackup)
  }

  const notebooks: Notebook[] = value.notebooks.map((notebook, index) => {
    if (!isNotebook(notebook)) throw new Error(t.backup.invalidNotebook(index + 1))
    return { id: notebook.id, name: notebook.name, parent: notebook.parent }
  })
  const notes: Note[] = value.notes.map((note, index) => {
    if (!isNote(note)) throw new Error(t.backup.invalidNote(index + 1))
    return {
      id: note.id,
      title: note.title,
      nb: note.nb,
      body: note.body,
      tags: [...note.tags],
      fav: note.fav,
      pinned: note.pinned,
      trashed: note.trashed,
      created: note.created,
      updated: note.updated,
      ...(note.deleted !== undefined && { deleted: note.deleted }),
    }
  })

  return { notebooks, notes }
}

export function mergeDb(current: Db, incoming: Db): { db: Db; added: number; updated: number } {
  const notebookIds = new Set([...current.notebooks, ...incoming.notebooks].map(notebook => notebook.id))
  const notebooks = [...current.notebooks]
  const knownNotebookIds = new Set(current.notebooks.map(notebook => notebook.id))
  for (const notebook of incoming.notebooks) {
    if (!knownNotebookIds.has(notebook.id)) {
      notebooks.push(notebook)
      knownNotebookIds.add(notebook.id)
    }
  }

  let added = 0
  let updated = 0
  const notes = [...current.notes]
  const noteIndexes = new Map(current.notes.map((note, index) => [note.id, index]))

  for (const incomingNote of incoming.notes) {
    const index = noteIndexes.get(incomingNote.id)
    if (index === undefined) {
      const note = notebookIds.has(incomingNote.nb) ? incomingNote : { ...incomingNote, nb: 'inbox' }
      noteIndexes.set(note.id, notes.length)
      notes.push(note)
      if (!note.deleted) added++ // un tombstone necunoscut nu e o notiță adăugată
    } else if (incomingNote.updated > notes[index].updated) {
      notes[index] = notebookIds.has(incomingNote.nb) ? incomingNote : { ...incomingNote, nb: 'inbox' }
      updated++
    }
  }

  return { db: { notebooks, notes }, added, updated }
}
