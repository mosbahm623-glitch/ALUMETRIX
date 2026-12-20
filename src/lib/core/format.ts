const nf = new Intl.NumberFormat('ar-EG-u-nu-latn', { maximumFractionDigits: 2 })
/** 12500.5 as "12,500.5" (Latin digits, like the factory's papers). */
export const num = (n: number) => nf.format(n)

/** YYYY-MM-DD as DD-MM-YYYY. */
export const dateText = (iso: string) => iso.split('-').reverse().join('-')

/** Today as YYYY-MM-DD in the local time zone (what <input type="date"> and the database use). */
export const todayISO = () => new Date().toLocaleDateString('en-CA')

/** A form text box value as the database wants it: trimmed, and empty as null. */
export const textOrNull = (v: string) => v.trim() || null

/** A form number box value: a finite number, or null when empty or not a number. */
export const numberOrNull = (v: string) => {
  const t = v.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** "نسخة 21 · 20-12-2026": the build's number (changes made to main so far) and the day it was made, so anyone can tell which version they run. */
export const versionText = () =>
  `نسخة ${import.meta.env.VITE_APP_VERSION ?? 'dev'} · ${dateText(import.meta.env.VITE_APP_BUILT ?? todayISO())}`
