import { latinDigits } from './format'

/** The sizes a quantity formula may use, for one window: lengths in metres, the area in square metres. */
export const SIZE_NAMES = ['العرض', 'الارتفاع', 'المحيط', 'المساحة'] as const
type SizeName = (typeof SIZE_NAMES)[number]
export type WindowSize = Record<SizeName, number>

export function windowSize(widthCm: number, heightCm: number): WindowSize {
  const [w, h] = [widthCm / 100, heightCm / 100]
  return { العرض: w, الارتفاع: h, المحيط: 2 * (w + h), المساحة: w * h }
}

/** Rounding to a whole number, written before brackets: "لأعلى(العرض ÷ 0.5)". */
export const ROUNDINGS = ['لأعلى', 'لأقل'] as const
type Rounding = (typeof ROUNDINGS)[number]
// the tiny error of decimal arithmetic goes first, or 3 kept as 3.0000000000000004 would go up to 4
const exact = (n: number) => Number(n.toFixed(9))
const ROUND: Record<Rounding, (n: number) => number> = {
  لأعلى: (n) => Math.ceil(exact(n)),
  لأقل: (n) => Math.floor(exact(n)),
}

/** A number variable a formula may use, written by its code. No value: it is typed later, with each quote. */
export type FormulaVar = { code: string; name: string; unit: string | null; value: number | null }

/** A component's own variables come before the model's when both have the same code. */
export const mergeVars = (model: FormulaVar[], own: FormulaVar[]) => [
  ...model.filter((m) => !own.some((o) => o.code === m.code)),
  ...own,
]

/** Spelling that people mix (أ/ا, ة/ه, with or without ال) reads as the same name. */
const plain = (word: string) => word.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/^ال/, '')
const named = <T extends string>(names: readonly T[], word: string) => names.find((n) => plain(n) === plain(word))

/** Written after a number that is in centimetres; the number is then read in metres, like the sizes. */
export const CM = 'سم'
const TOKEN = /\s*(?:(\d+(?:\.\d+)?|\.\d+)(\s*سم(?![\u0621-\u064a]))?|([\u0621-\u064a]+)|([a-z][a-z0-9_]*)|([-+*/()]))/y

type Result = { error: string } | { value: number }

/**
 * A quantity as typed: a number ("3") or a formula ("المحيط × 1.1", "(العرض - 7.5 سم) × sash_count"). Knows + - × ÷,
 * brackets, rounding, centimetres after a number, the size names and the codes of the variables given, and nothing else.
 */
export function evaluate(text: string, size: WindowSize, vars: FormulaVar[]): Result {
  const source = latinDigits(text).replace(/[×X]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').trim()
  const tokens: (number | string)[] = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < source.length) {
    const at = TOKEN.lastIndex
    const m = TOKEN.exec(source)
    if (!m) return { error: `مش مفهوم: "${source.slice(at).trim()}"` }
    const [, digits, cm, word, code, sign] = m
    if (digits) tokens.push(cm ? Number(digits) / 100 : Number(digits))
    else if (word) {
      const name = named(SIZE_NAMES, word)
      const rounding = named(ROUNDINGS, word)
      if (plain(word) === 'عدد') return { error: 'شيل "العدد": الإجمالي بيتضرب في عدد الشبابيك لوحده' }
      if (word === CM) return { error: 'اكتب الرقم قبل "سم"، زي 7.5 سم' }
      if (!name && !rounding) return { error: `"${word}" مش من متغيرات المقاس` }
      tokens.push(name ? size[name] : rounding!)
    } else if (code) {
      const known = vars.find((v) => v.code === code)
      if (!known && code.startsWith('x')) {
        // the letter x between two things is "times": read on from just after it
        tokens.push('*')
        TOKEN.lastIndex -= code.length - 1
      } else if (!known) return { error: `"${code}" مش متعرّف أو مالوش قيمة في الموديل` }
      else if (known.value === null) return { error: `"${known.name}" لسه مالوش قيمة` }
      else tokens.push(known.value)
    } else tokens.push(sign)
  }
  let i = 0
  // each step gives NaN when the formula is not complete there
  const factor = (): number => {
    const t = tokens[i++]
    if (typeof t === 'number') return t
    if (t === '-') return -factor()
    const rounding = ROUNDINGS.find((r) => r === t)
    if (rounding) return tokens[i] === '(' ? ROUND[rounding](factor()) : NaN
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

/**
 * What is wrong with a quantity as typed, or null. Tried on a 1.2 × 1.5 m window; a variable that is typed later is
 * tried with an odd number, one that no formula cancels to zero by chance.
 */
export function formulaError(text: string, vars: FormulaVar[]): string | null {
  const tried = vars.map((v) => ({ ...v, value: v.value ?? 1.2345 }))
  const result = evaluate(text, windowSize(120, 150), tried)
  return 'error' in result ? result.error : null
}

/** The formula with the variables' names in place of their codes, for people to read. */
export const readable = (text: string, vars: FormulaVar[]) =>
  text.replace(/[a-z][a-z0-9_]*/g, (code) => vars.find((v) => v.code === code)?.name ?? code)
