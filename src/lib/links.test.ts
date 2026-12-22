import { beforeEach, describe, expect, it } from 'vitest'
import { seed } from '../data/seed'
import { setLang } from '../i18n'
import type { Db, Note } from '../types'
import { layout, linkGraph, wikilinks } from './links'

beforeEach(() => setLang('ro'))

const note = (id: string, title: string, body: string, trashed = false): Note =>
  ({ id, title, body, trashed, nb: 'inbox', tags: [], fav: false, pinned: false, created: 0, updated: 0 })

describe('links', () => {
  it('extrage titlurile, fără cod și fără duplicate', () => {
    expect(wikilinks('[[ A ]] și [[a]], `[[B]]`\n```\n[[C]]\n```\n[[D]] [[]]')).toEqual(['A', 'D'])
  })
  it('rezolvă titlurile și ignoră ținte inexistente, auto-legături și coșul', () => {
    const db: Db = { notebooks: [], notes: [
      note('a', 'Călătorii', '[[calatorii]] [[Plan]] [[Nu există]] [[Gunoi]]'),
      note('b', 'Plan', '[[CĂLĂTORII]]'),
      note('c', 'Gunoi', '[[Plan]]', true),
      note('d', 'Singură', ''),
    ] }
    const g = linkGraph(db)
    expect(g.edges).toEqual([['a', 'b']])
    expect(g.nodes.map(n => n.id)).toEqual(['a', 'b'])
  })
  it('graful din seed', () => {
    expect(linkGraph(seed()).edges).toHaveLength(4) // Plan ↔ Idei apare în ambele sensuri, o singură muchie
  })
  it('layout determinist, în limite', () => {
    const ids = ['a', 'b', 'c', 'd']
    const edges: [string, string][] = [['a', 'b'], ['b', 'c']]
    const p = layout(ids, edges, 600)
    expect(layout(ids, edges, 600)).toEqual(p)
    for (const { x, y } of p.values()) {
      expect(x).toBeGreaterThanOrEqual(40); expect(x).toBeLessThanOrEqual(560)
      expect(y).toBeGreaterThanOrEqual(40); expect(y).toBeLessThanOrEqual(560)
    }
  })
})
