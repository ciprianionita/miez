import { expect, test } from 'vitest'
import { dayKey } from './dates'

test('dayKey: YYYY-MM-DD în ora locală, cu zero în față', () => {
  expect(dayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
})
