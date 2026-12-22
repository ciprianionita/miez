import { beforeEach, describe, expect, it } from 'vitest'
import { seed } from '../data/seed'
import { setLang } from '../i18n'
import { allTags, backlinks, canMove, nbPath, notesFor, removeNotebook, sorted } from './notes'
import { countLabel, norm, plain, unescapeWikilinks, wordLabel } from './text'

const db = seed()

beforeEach(() => setLang('ro'))

describe('notes', () => {
  it('filtrează pe view-uri', () => {
    expect(notesFor(db, 'all')).toHaveLength(7) // n8 e în coș
    expect(notesFor(db, 'trash').map(n => n.id)).toEqual(['n8'])
    expect(notesFor(db, 'nb:personal').map(n => n.id).sort()).toEqual(['n3', 'n4', 'n7']) // include sub-carnetul Călătorii
    expect(notesFor(db, 'tag:important').map(n => n.id)).toEqual(['n1'])
  })
  it('ascunde tombstone-urile din toate view-urile, inclusiv din coș', () => {
    const withTombstones = { ...db, notes: db.notes.map(n => (n.id === 'n1' || n.id === 'n8' ? { ...n, deleted: 1 } : n)) }
    expect(notesFor(withTombstones, 'all').map(n => n.id)).not.toContain('n1')
    expect(notesFor(withTombstones, 'trash')).toEqual([])
  })
  it('pinned stă sus, apoi după dată', () => {
    expect(sorted(notesFor(db, 'all'), 'updated', 'all')[0].id).toBe('n1')
    expect(sorted(notesFor(db, 'all'), 'title', 'all').map(n => n.title)[1]).toBe('Cadouri de Crăciun')
  })
  it('backlinks și căi', () => {
    const plan = db.notes.find(n => n.id === 'n1')!
    expect(backlinks(db, plan).map(n => n.id).sort()).toEqual(['n2', 'n5', 'n6'])
    expect(nbPath(db, 'proiecte')).toEqual(['Work', 'Proiecte'])
    expect(nbPath(db, 'inbox')).toEqual(['Inbox'])
    expect(allTags(db).find(([t]) => t === 'work')?.[1]).toBe(3)
  })
})

describe('text', () => {
  it('plural românesc', () => {
    expect([0, 1, 2, 19, 20, 24, 100, 101].map(countLabel)).toEqual(['Nicio notiță', 'O notiță', '2 notițe', '19 notițe', '20 de notițe', '24 de notițe', '100 de notițe', '101 notițe'])
    expect(wordLabel(1)).toBe('1 cuvânt')
  })
  it('normalizare și text simplu', () => {
    expect(norm('Călătorii')).toBe('calatorii')
    expect(plain('## Titlu\n- [x] **gata** cu [[Plan]]')).toBe('Titlu gata cu Plan')
  })
  it('wikilinks scapă de escaparea Tiptap', () => {
    expect(unescapeWikilinks('cum e \\[\\[Plan\\_v2\\]\\] și \\*x')).toBe('cum e [[Plan_v2]] și \\*x')
  })
  it('șterge carnetul cu sub-carnete și mută notițele în Inbox', () => {
    const out = removeNotebook(db, 'personal')
    expect(out.notebooks.some(b => b.id === 'personal' || b.id === 'calatorii')).toBe(false)
    expect(out.notes.filter(n => ['n3', 'n4', 'n7'].includes(n.id)).every(n => n.nb === 'inbox')).toBe(true)
    expect(out.notes.find(n => n.id === 'n4')?.updated).toBe(db.notes.find(n => n.id === 'n4')?.updated)
  })
  it('nu mută un carnet în el însuși sau într-un descendent', () => {
    expect(canMove(db, 'personal', 'calatorii')).toBe(false)
    expect(canMove(db, 'personal', 'personal')).toBe(false)
    expect(canMove(db, 'calatorii', null)).toBe(true)
    expect(canMove(db, 'calatorii', 'work')).toBe(true)
  })
})
