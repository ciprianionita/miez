// URL-ul aplicației: `#/<view>/<noteId>`. Hash, nu path: merge pe orice hosting static și offline (D16).
import type { View } from '../types'

const FIXED = ['all', 'inbox', 'fav', 'recent', 'trash']

export const toHash = (view: View, noteId: string | null) =>
  `#/${encodeURIComponent(view)}${noteId ? `/${encodeURIComponent(noteId)}` : ''}`

export function parseHash(hash: string): { view: View | null; noteId: string | null } {
  const [rawView = '', rawNote = ''] = hash.replace(/^#\/?/, '').split('/')
  let view: string, noteId: string
  try { view = decodeURIComponent(rawView); noteId = decodeURIComponent(rawNote) } catch { return { view: null, noteId: null } }
  const valid = FIXED.includes(view) || /^(nb|tag):.+/.test(view)
  return { view: valid ? view as View : null, noteId: noteId || null }
}
