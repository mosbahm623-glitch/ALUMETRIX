import { describe, expect, it } from 'vitest'
import { evaluate, formulaError, mergeVars, readable, windowSize, type FormulaVar } from './formula'

const size = windowSize(150, 120)
const v = (code: string, value: number | null, name = code): FormulaVar => ({ code, name, unit: null, value })
const vars = [v('sash_count', 2, 'عدد الضلف'), v('cut_x', 0.1, 'خصم'), v('later', null, 'المقابض')]
const value = (text: string) => {
  const r = evaluate(text, size, vars)
  return 'value' in r ? Number(r.value.toFixed(6)) : r.error
}

describe('evaluate', () => {
  it('takes a plain number', () => {
    expect(value('3')).toBe(3)
    expect(value(' ٣٫٥ ')).toBe(3.5)
  })
  it('knows the sizes: metres and square metres', () => {
    expect(value('العرض')).toBe(1.5)
    expect(value('الارتفاع')).toBe(1.2)
    expect(value('المحيط')).toBe(5.4)
    expect(value('المساحة')).toBe(1.8)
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
  it('takes a variable by its code', () => {
    expect(value('(العرض - cut_x) × sash_count')).toBe(2.8)
    expect(value('width')).toBe('"width" مش متعرّف أو مالوش قيمة في الموديل')
    expect(value('later + 1')).toBe('"المقابض" لسه مالوش قيمة')
  })
  it('reads the letter x between two things as times, and leaves it alone inside a code', () => {
    for (const text of ['2x3', '2 x 3', '2X3', '2 x3', '3xsash_count']) expect(value(text)).toBe(6)
    expect(value('10xcut_x')).toBe(1)
  })
  it('reads a number followed by سم as centimetres', () => {
    expect(value('العرض - 7.5 سم')).toBe(1.425)
    expect(value('(العرض - 7.5 سم) ÷ 2 × 4 + (الارتفاع - 6سم) × 4')).toBe(
      value('(العرض - 0.075) ÷ 2 × 4 + (الارتفاع - 0.06) × 4'),
    )
    expect(value('١٠ سم × 2')).toBe(0.2)
    expect(value('العرض - سم')).toContain('اكتب الرقم قبل')
    expect(value('5 سمك')).toContain('مش من متغيرات المقاس')
    expect(value('5 سم سم')).toContain('اكتب الرقم قبل')
  })
  it('rounds to a whole number, up or down', () => {
    expect(value('لأعلى(العرض ÷ 0.4)')).toBe(4)
    expect(value('لاقل(العرض ÷ 0.4) + 1')).toBe(4)
    expect(value('sash_count × لأعلى(1.1)')).toBe(4)
    // 0.1 × 3 ÷ 0.1 is a hair over 3 in decimal arithmetic
    expect(value('لأعلى(cut_x × 3 ÷ 0.1)')).toBe(3)
    expect(value('لأعلى 3')).toBe('المعادلة ناقصة أو مكتوبة غلط')
  })
  it('refuses the number of windows: the total is multiplied by it already', () => {
    expect(value('المحيط × العدد')).toContain('شيل "العدد"')
    expect(value('عدد')).toContain('شيل "العدد"')
  })
  it('says what is wrong', () => {
    expect(value('الطول × 2')).toBe('"الطول" مش من متغيرات المقاس')
    expect(value('المحيط % 2')).toBe('مش مفهوم: "% 2"')
    for (const bad of ['المحيط ×', '(2 + 3', '2 3', ')', '', '1.2.3', '2 + × 3'])
      expect(value(bad)).toBe('المعادلة ناقصة أو مكتوبة غلط')
    expect(value('5 / (sash_count - 2)')).toBe('المعادلة بتقسم على صفر')
  })
  it('runs nothing but arithmetic', () => {
    expect(value('constructor')).toContain('مش متعرّف')
    expect(value('alert(1)')).toContain('مش متعرّف')
  })
})

describe('formulaError', () => {
  it('is null for a good quantity', () => {
    expect(formulaError('المحيط × 1.1', [])).toBeNull()
    expect(formulaError('المحيط ×', [])).toBe('المعادلة ناقصة أو مكتوبة غلط')
  })
  it('accepts a variable that is typed later', () => {
    expect(formulaError('المحيط ÷ (later - 1)', vars)).toBeNull()
    expect(formulaError('المحيط × other', vars)).toContain('other')
  })
})

describe('mergeVars / readable', () => {
  it("puts the component's own number in place of the model's with the same code", () => {
    expect(mergeVars([v('a', 1), v('b', 2)], [v('b', 3)])).toEqual([v('a', 1), v('b', 3)])
  })
  it('shows codes by their names', () => {
    expect(readable('(العرض - cut_x) × sash_count + other', vars)).toBe('(العرض - خصم) × عدد الضلف + other')
  })
})
