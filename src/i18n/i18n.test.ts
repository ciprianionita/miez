import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { seed } from '../data/seed'
import { countLabel } from '../lib/text'
import { rel } from '../lib/dates'
import { viewTitle } from '../lib/notes'
import { en } from './en'
import { lang, setLang } from './index'
import { ro } from './ro'

function shape(value: unknown): unknown {
  if (typeof value === 'function') return { kind: 'function', length: value.length }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, shape(child)]))
  }
  return typeof value
}

describe('i18n', () => {
  beforeEach(() => setLang('ro'))
  afterEach(() => setLang('ro'))

  it('keeps the same recursive keys and function signatures in both dictionaries', () => {
    expect(shape(en)).toEqual(shape(ro))
  })

  it('formats note counts with Romanian and English plurals', () => {
    expect([0, 1, 2, 19, 20, 101, 120].map(countLabel)).toEqual([
      'Nicio notiță', 'O notiță', '2 notițe', '19 notițe', '20 de notițe', '101 notițe', '120 de notițe',
    ])

    setLang('en')
    expect([0, 1, 2].map(countLabel)).toEqual(['No notes', '1 note', '2 notes'])
  })

  it('uses the active language throughout the library', () => {
    setLang('en')
    expect(lang).toBe('en')
    expect(viewTitle(seed(), 'trash')).toBe('Trash')
    expect(rel(Date.now())).toMatch(/^Today/)
    expect(countLabel(8)).toBe('8 notes')
  })
})
