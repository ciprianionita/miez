// Graful legăturilor [[...]]: parser + layout, pure (vezi links.test.ts).
import type { Db, Note } from '../types'
import { findByTitle, live } from './notes'
import { norm } from './text'

/** Titlurile din [[...]], fără cele din cod, fără duplicate (fără diacritice/majuscule). */
export function wikilinks(md: string): string[] {
  const text = md.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`\n]*`/g, ' ')
  const seen = new Map<string, string>()
  for (const m of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
    const title = m[1].trim()
    if (title && !seen.has(norm(title))) seen.set(norm(title), title)
  }
  return [...seen.values()]
}

/** Notițele active legate între ele; muchii unice, neorientate, fără auto-legături sau ținte inexistente. */
export function linkGraph(db: Db): { nodes: Note[]; edges: [string, string][] } {
  const edges = new Map<string, [string, string]>()
  for (const n of live(db))
    for (const title of wikilinks(n.body)) {
      const to = findByTitle(db, title)
      if (!to || to.id === n.id) continue
      const pair: [string, string] = n.id < to.id ? [n.id, to.id] : [to.id, n.id]
      edges.set(pair.join('\n'), pair)
    }
  const ids = new Set([...edges.values()].flat())
  return { nodes: live(db).filter(n => ids.has(n.id)), edges: [...edges.values()] }
}

/** Force layout determinist: pornește din cerc, iterații fixe. Coordonatele rămân în [pad, size - pad]. */
// shortcut: O(n²) per iterație, ok pentru câteva sute de notițe; peste asta, quadtree sau worker.
export function layout(ids: string[], edges: [string, string][], size: number, iterations = 300) {
  const c = size / 2, pad = 40
  const k = (size - 2 * pad) / Math.sqrt(ids.length || 1) / 2 // distanța „ideală” între noduri
  const p = new Map(ids.map((id, i) => {
    const a = (2 * Math.PI * i) / ids.length
    return [id, { x: c + (c - pad) * Math.cos(a), y: c + (c - pad) * Math.sin(a) }]
  }))
  for (let it = 0; it < iterations; it++) {
    const temp = (size / 10) * (1 - it / iterations) // pas maxim, scade la fiecare iterație
    const d = new Map(ids.map(id => [id, { x: 0, y: 0 }]))
    const push = (a: string, b: string, f: (dist: number) => number) => {
      const pa = p.get(a)!, pb = p.get(b)!
      const dx = pa.x - pb.x, dy = pa.y - pb.y, dist = Math.hypot(dx, dy) || 0.01
      const s = f(dist) / dist
      d.get(a)!.x += dx * s; d.get(a)!.y += dy * s
      d.get(b)!.x -= dx * s; d.get(b)!.y -= dy * s
    }
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) push(ids[i], ids[j], dist => (k * k) / dist)
    for (const [a, b] of edges) if (p.has(a) && p.has(b)) push(a, b, dist => -(dist * dist) / k)
    for (const id of ids) {
      const pt = p.get(id)!, v = d.get(id)!
      // gravitație slabă spre centru, ca grupurile neconectate să nu fugă la margini
      v.x += (c - pt.x) * 0.05; v.y += (c - pt.y) * 0.05
      const len = Math.hypot(v.x, v.y) || 1, step = Math.min(len, temp)
      pt.x = Math.min(size - pad, Math.max(pad, pt.x + (v.x / len) * step))
      pt.y = Math.min(size - pad, Math.max(pad, pt.y + (v.y / len) * step))
    }
  }
  return p
}
