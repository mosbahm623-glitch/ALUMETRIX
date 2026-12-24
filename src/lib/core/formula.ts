import { latinDigits } from './format'

/** What a quantity formula may use, for one window: lengths in metres, the area in square metres. */
export const SIZE_NAMES = ['العرض', 'الارتفاع', 'المحيط', 'المساحة', 'العدد'] as const
type SizeName = (typeof SIZE_NAMES)[number]
export type WindowSize = Record<SizeName, number>

export function windowSize(widthCm: number, heightCm: number, count: number): WindowSize {
  const [w, h] = [widthCm / 100, heightCm / 100]
  return { العرض: w, الارتفاع: h, المحيط: 2 * (w + h), المساحة: w * h, العدد: count }
}

/** Spelling that people mix (أ/ا, ة/ه, with or without ال) reads as the same name. */
const plain = (word: string) => word.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/^ال/, '')
const nameOf = (word: string) => SIZE_NAMES.find((n) => plain(n) === plain(word))

const TOKEN = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([\u0621-\u064a]+)|([-+*/()]))/y

type Result = { error: string } | { value: number }

/**
 * A quantity as typed: a number ("3") or a formula ("المحيط × 1.1", "(العرض + الارتفاع) * 2"). Knows + - × ÷, brackets
 * and the size names, and nothing else.
 */
export function evaluate(text: string, size: WindowSize): Result {
  const source = latinDigits(text).replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').trim()
  const tokens: (number | string)[] = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < source.length) {
    const at = TOKEN.lastIndex
    const m = TOKEN.exec(source)
    if (!m) return { error: `مش مفهوم: "${source.slice(at).trim()}"` }
    if (m[2]) {
      const name = nameOf(m[2])
      if (!name) return { error: `"${m[2]}" مش من متغيرات المقاس` }
      tokens.push(size[name])
    } else tokens.push(m[1] ? Number(m[1]) : m[3])
  }
  let i = 0
  // each step gives NaN when the formula is not complete there
  const factor = (): number => {
    const t = tokens[i++]
    if (typeof t === 'number') return t
    if (t === '-') return -factor()
    if (t !== '(') return NaN
    const inside = sum()
    return tokens[i++] === ')' ? inside : NaN
  }
  const product = (): number => {
    let v = factor()
    while (tokens[i] === '*' || tokens[i] === '/') v = tokens[i++] === '*' ? v * factor() : v / factor()
    return v
  }
  const sum = (): number => {
    let v = product()
    while (tokens[i] === '+' || tokens[i] === '-') v = tokens[i++] === '+' ? v + product() : v - product()
    return v
  }
  const value = sum()
  if (i !== tokens.length || Number.isNaN(value)) return { error: 'المعادلة ناقصة أو مكتوبة غلط' }
  return Number.isFinite(value) ? { value } : { error: 'المعادلة بتقسم على صفر' }
}

/** What is wrong with a quantity as typed, or null. Tried on a 1.2 × 1.5 m window. */
export function formulaError(text: string): string | null {
  const result = evaluate(text, windowSize(120, 150, 1))
  return 'error' in result ? result.error : null
}
