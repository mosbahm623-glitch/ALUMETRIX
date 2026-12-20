import { describe, expect, it } from 'vitest'
import { numberOrNull } from './format'

describe('numberOrNull', () => {
  it('reads Latin, Arabic-Indic and Persian digits the same', () => {
    expect(numberOrNull('150')).toBe(150)
    expect(numberOrNull('١٥٠')).toBe(150)
    expect(numberOrNull('۱۵۰')).toBe(150)
  })
  it('reads the Arabic decimal mark and ignores the Arabic thousands mark', () => {
    expect(numberOrNull('١٢٫٥')).toBe(12.5)
    expect(numberOrNull('١٬٢٠٠')).toBe(1200)
  })
  it('is null when empty or not a number', () => {
    expect(numberOrNull('  ')).toBeNull()
    expect(numberOrNull('abc')).toBeNull()
    expect(numberOrNull('١٢أ')).toBeNull()
  })
})
