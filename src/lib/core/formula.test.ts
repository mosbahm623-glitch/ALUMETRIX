import { describe, expect, it } from 'vitest'
import { evaluate, formulaError, windowSize } from './formula'

const size = windowSize(150, 120, 2)
const value = (text: string) => {
  const r = evaluate(text, size)
  return 'value' in r ? Number(r.value.toFixed(6)) : r.error
}

describe('evaluate', () => {
  it('takes a plain number', () => {
    expect(value('3')).toBe(3)
    expect(value(' ٣٫٥ ')).toBe(3.5)
  })
  it('knows the sizes: metres, square metres and the count', () => {
    expect(value('العرض')).toBe(1.5)
    expect(value('الارتفاع')).toBe(1.2)
    expect(value('المحيط')).toBe(5.4)
    expect(value('المساحة')).toBe(1.8)
    expect(value('العدد')).toBe(2)
  })
  it('works out the examples it was asked for', () => {
    expect(value('المحيط × 1.1')).toBe(5.94)
    expect(value('العرض × الارتفاع')).toBe(1.8)
    expect(value('المحيط')).toBe(5.4)
  })
  it('keeps the order of the operations, and the brackets', () => {
    expect(value('2 + 3 * 4')).toBe(14)
    expect(value('(2 + 3) x 4')).toBe(20)
    expect(value('10 - 2 - 3')).toBe(5)
    expect(value('12 ÷ 2 / 3')).toBe(2)
    expect(value('-2 + العرض * 2')).toBe(1)
  })
  it('reads the usual spellings of a name', () => {
    expect(value('المساحه')).toBe(1.8)
    expect(value('ارتفاع')).toBe(1.2)
    expect(value('الإرتفاع')).toBe(1.2)
  })
  it('says what is wrong', () => {
    expect(value('الطول × 2')).toBe('"الطول" مش من متغيرات المقاس')
    expect(value('المحيط % 2')).toBe('مش مفهوم: "% 2"')
    for (const bad of ['المحيط ×', '(2 + 3', '2 3', ')', '', '1.2.3', '2 + × 3'])
      expect(value(bad)).toBe('المعادلة ناقصة أو مكتوبة غلط')
    expect(value('5 / (العدد - 2)')).toBe('المعادلة بتقسم على صفر')
  })
  it('runs nothing but arithmetic', () => {
    expect(value('constructor')).toContain('مش مفهوم')
  })
})

describe('formulaError', () => {
  it('is null for a good quantity', () => {
    expect(formulaError('المحيط × 1.1')).toBeNull()
    expect(formulaError('المحيط ×')).toBe('المعادلة ناقصة أو مكتوبة غلط')
  })
})
