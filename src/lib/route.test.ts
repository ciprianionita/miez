import { describe, expect, it } from 'vitest'
import { parseHash, toHash } from './route'

describe('route', () => {
  it('round-trips view and note', () => {
    for (const view of ['all', 'trash', 'nb:abc', 'tag:cu spațiu ă/x'] as const)
      for (const noteId of ['k3j2', null])
        expect(parseHash(toHash(view, noteId))).toEqual({ view, noteId })
  })
  it('rejects garbage', () => {
    expect(parseHash('')).toEqual({ view: null, noteId: null })
    expect(parseHash('#/nope/x')).toEqual({ view: null, noteId: 'x' })
    expect(parseHash('#/%E0%A4%A')).toEqual({ view: null, noteId: null })
  })
})
