import { beforeEach, describe, expect, it } from 'vitest'
import { seed } from '../data/seed'
import { setLang } from '../i18n'
import type { Db, Note } from '../types'
import {
  allNotesFileName, allNotesToMarkdown, backupFileName, makeBackup, markdownToNote, mergeDb, noteFileName, noteToMarkdown, parseBackup,
} from './backup'

const now = new Date('2026-11-25T10:00:00.000Z')

beforeEach(() => setLang('ro'))

describe('backup', () => {
  it('face round-trip pentru baza de date', () => {
    const db = seed()
    expect(parseBackup(JSON.stringify(makeBackup(db, now)))).toEqual(db)
  })

  it('exportă Markdown cu sau fără titlu și numează backup-ul după data locală', () => {
    const note = { ...seed().notes[0], title: 'Titlu', body: 'Text' }
    expect(noteToMarkdown(note)).toBe('# Titlu\n\nText\n')
    expect(noteToMarkdown({ ...note, title: '' })).toBe('Text\n')
    expect(backupFileName(new Date(2026, 10, 5))).toBe('miez-backup-2026-11-05.json')
  })

  it('exportă toate notițele active în ordinea carnetului și a titlului', () => {
    const updated = new Date(2026, 10, 24).getTime()
    const note = (id: string, title: string, nb: string, tags: string[], body: string, trashed = false): Note => ({
      id, title, nb, tags, body, trashed, fav: false, pinned: false, created: updated, updated,
    })
    const db: Db = {
      notebooks: [
        { id: 'beta', name: 'Beta', parent: null },
        { id: 'alfa', name: 'Alfa', parent: null },
      ],
      notes: [
        note('beta', 'Mere', 'beta', ['fruct', 'verde'], 'În coșul de fructe.'),
        note('zebra', 'Zebră', 'alfa', [], 'Dungată.'),
        note('untitled', '', 'alfa', ['idee'], 'O idee.'),
        note('trashed', 'Ascunsă', 'alfa', [], 'Ștearsă.', true),
      ],
    }
    const date = now.toLocaleDateString('ro-RO')
    const modified = new Date(updated).toLocaleDateString('ro-RO')

    expect(allNotesToMarkdown(db, now)).toBe(
      `# Miez — export ${date}\n3 notițe\n\n---\n\n`
      + `# Fără titlu\n> Carnet: Alfa · Taguri: #idee · Modificată: ${modified}\n\nO idee.\n\n---\n\n`
      + `# Zebră\n> Carnet: Alfa · Modificată: ${modified}\n\nDungată.\n\n---\n\n`
      + `# Mere\n> Carnet: Beta · Taguri: #fruct #verde · Modificată: ${modified}\n\nÎn coșul de fructe.\n`,
    )
  })

  it('numește exportul global cu data locală', () => {
    expect(allNotesFileName(new Date(2026, 10, 5))).toBe('miez-notite-2026-11-05.md')
  })

  it('exportul fără notițe active conține doar antetul', () => {
    expect(allNotesToMarkdown({ notebooks: [], notes: [] }, now))
      .toBe(`# Miez — export ${now.toLocaleDateString('ro-RO')}\nNicio notiță\n`)
  })

  it('respinge JSON și structuri invalide cu mesaje explicite', () => {
    expect(() => parseBackup('{')).toThrow('Fișierul nu e JSON valid')
    expect(() => parseBackup(JSON.stringify({ app: 'altceva', version: 1, notebooks: [], notes: [] })))
      .toThrow('Fișierul nu e un backup Miez')
    expect(() => parseBackup(JSON.stringify({ app: 'miez', version: 2, notebooks: [], notes: [] })))
      .toThrow('Versiune de backup necunoscută')
    expect(() => parseBackup(JSON.stringify({ app: 'miez', version: 1, notebooks: [], notes: [{}] })))
      .toThrow('Notiță invalidă la poziția 1')
    const note = { ...seed().notes[0], body: 42 }
    expect(() => parseBackup(JSON.stringify({ app: 'miez', version: 1, notebooks: [], notes: [note] })))
      .toThrow('Notiță invalidă la poziția 1')
  })

  it('combină doar intrările noi sau notițele mai recente', () => {
    const existing = seed()
    const currentNote = existing.notes[0]
    const newer = { ...currentNote, title: 'Nou', updated: currentNote.updated + 1 }
    const addedNote: Note = { ...currentNote, id: 'importat', nb: 'inexistent', updated: currentNote.updated }
    const incoming: Db = {
      notebooks: [{ id: 'nou-carnet', name: 'Nou', parent: null }],
      notes: [newer, addedNote],
    }

    const result = mergeDb(existing, incoming)
    expect(result.added).toBe(1)
    expect(result.updated).toBe(1)
    expect(result.db.notes.find(note => note.id === currentNote.id)?.title).toBe('Nou')
    expect(result.db.notes.find(note => note.id === 'importat')?.nb).toBe('inbox')
    expect(result.db.notes.find(note => note.id === existing.notes[1].id)).toBe(existing.notes[1])
    expect(result.db.notebooks.find(notebook => notebook.id === 'nou-carnet')).toEqual(incoming.notebooks[0])
    expect(result.db.notes).toHaveLength(existing.notes.length + 1)
    expect(result.db.notebooks).toHaveLength(existing.notebooks.length + 1)
  })

  it('păstrează referințele și nu înlocuiește datele existente cu versiuni mai vechi', () => {
    const db = seed()
    const incoming: Db = {
      notebooks: db.notebooks.map(notebook => ({ ...notebook, name: 'Schimbat' })),
      notes: db.notes.map(note => ({ ...note, title: 'Vechi', updated: note.updated - 1 })),
    }

    const result = mergeDb(db, incoming)
    expect(result.added).toBe(0)
    expect(result.updated).toBe(0)
    expect(result.db.notes.every((note, index) => note === db.notes[index])).toBe(true)
    expect(result.db.notebooks.every((notebook, index) => notebook === db.notebooks[index])).toBe(true)
  })

  it('sanitizează numele fișierului Markdown', () => {
    const note = { ...seed().notes[0], title: 'Plan/Proiect: "Nou".md' }
    expect(noteFileName(note)).toBe('PlanProiect Nou.md.md')
    expect(noteFileName({ ...note, title: ' /:*? ' })).toBe('notita.md')
    expect(noteFileName({ ...note, title: `${'a'.repeat(85)} ` })).toBe(`${'a'.repeat(80)}.md`)
  })

  it('importă Markdown: titlul din `# ` sau din numele fișierului, fără frontmatter', () => {
    const note = seed().notes[0]
    const back = markdownToNote(noteFileName(note), noteToMarkdown(note), 5)
    expect(back).toMatchObject({ title: note.title, body: note.body.trim(), nb: 'inbox', created: 5, updated: 5 })

    expect(markdownToNote('Idei.md', '---\r\ntags: [a]\r\n---\r\nText simplu\r\n', 1))
      .toMatchObject({ title: 'Idei', body: 'Text simplu' })
    expect(markdownToNote('gol.markdown', '', 1)).toMatchObject({ title: 'gol', body: '' })
  })

  describe('ștergeri (tombstones)', () => {
    const tombstone = (note: Note, updated: number): Note => ({ ...note, title: '', body: '', tags: [], deleted: updated, updated })

    it('păstrează `deleted` la round-trip și respinge valori invalide', () => {
      const db = seed()
      db.notes[0] = tombstone(db.notes[0], 99)
      expect(parseBackup(JSON.stringify(makeBackup(db, now)))).toEqual(db)
      const bad = { ...seed().notes[0], deleted: 'ieri' }
      expect(() => parseBackup(JSON.stringify({ app: 'miez', version: 1, notebooks: [], notes: [bad] })))
        .toThrow('Notiță invalidă la poziția 1')
    })

    it('o ștergere mai nouă din backup se propagă', () => {
      const db = seed()
      const deleted = tombstone(db.notes[0], db.notes[0].updated + 1)
      const result = mergeDb(db, { notebooks: [], notes: [deleted] })
      expect(result.db.notes.find(note => note.id === deleted.id)).toEqual(deleted)
    })

    it('un backup vechi nu readuce o notiță ștearsă', () => {
      const original = seed()
      const deleted = tombstone(original.notes[0], original.notes[0].updated + 1)
      const db = { ...original, notes: [deleted, ...original.notes.slice(1)] }
      const result = mergeDb(db, original)
      expect(result.db.notes[0]).toBe(deleted)
      expect(result.updated).toBe(0)
    })

    it('un tombstone necunoscut se păstrează, dar nu se numără ca adăugat', () => {
      const db = seed()
      const unknown = tombstone({ ...db.notes[0], id: 'necunoscut' }, 5)
      const result = mergeDb(db, { notebooks: [], notes: [unknown] })
      expect(result.added).toBe(0)
      expect(result.db.notes).toContainEqual(unknown)
    })
  })
})
