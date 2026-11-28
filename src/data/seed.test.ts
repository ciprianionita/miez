import { describe, expect, it } from 'vitest'
import { findByTitle } from '../lib/notes'
import type { Lang } from '../i18n'
import { seed } from './seed'

describe('bilingual seed', () => {
  it.each(['ro', 'en'] as const)('has a note for every wikilink in %s', (lang: Lang) => {
    const data = seed(lang)
    for (const note of data.notes) {
      for (const match of note.body.matchAll(/\[\[([^\]]+)\]\]/g)) {
        expect(findByTitle(data, match[1]?.trim() ?? '')).toBeDefined()
      }
    }
  })

  it('keeps note and notebook ids across languages', () => {
    const ro = seed('ro')
    const en = seed('en')
    expect(en.notes.map(note => note.id)).toEqual(ro.notes.map(note => note.id))
    expect(en.notebooks.map(notebook => notebook.id)).toEqual(ro.notebooks.map(notebook => notebook.id))
  })

  it('does not include Romanian diacritics in the English seed', () => {
    expect(JSON.stringify(seed('en'))).not.toMatch(/[ăâîșțĂÂÎȘȚ]/)
  })
})
