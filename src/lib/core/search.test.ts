import { expect, test } from 'vitest'
import { matches } from './search'

test('finds a name however its letters are written', () => {
  expect(matches('احمد', ['أحمد سمير'])).toBe(true)
  expect(matches('شركه', ['شركة النور'])).toBe(true)
  expect(matches('مصطفي', ['مصطفى'])).toBe(true)
  expect(matches('منى', ['أحمد سمير'])).toBe(false)
})

test('every word must be found, in any order and any field', () => {
  expect(matches('سمير مطبخ', ['أحمد سمير', 'شباك المطبخ', null])).toBe(true)
  expect(matches('سمير صالة', ['أحمد سمير', 'شباك المطبخ'])).toBe(false)
})

test('numbers in any digits, codes in any case, and an empty search', () => {
  expect(matches('١٢', ['عرض 12'])).toBe(true)
  expect(matches('p001', ['P001'])).toBe(true)
  expect(matches('  ', ['أي حاجة'])).toBe(true)
})
