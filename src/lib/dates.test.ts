import { expect, test } from 'vitest'
import { dayKey, fillTemplate } from './dates'

test('dayKey: YYYY-MM-DD în ora locală, cu zero în față', () => {
  expect(dayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
})

test('fillTemplate: înlocuiește toate aparițiile, restul rămâne neschimbat', () => {
  const d = new Date(2026, 11, 22)
  expect(fillTemplate('# {{title}}\n{{date}} · {{date}}', 'Ședință', d)).toBe('# Ședință\n2026-12-22 · 2026-12-22')
  expect(fillTemplate('fără variabile {{altceva}}', 'x', d)).toBe('fără variabile {{altceva}}')
})
