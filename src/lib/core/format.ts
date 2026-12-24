const nf = new Intl.NumberFormat('ar-EG-u-nu-latn', { maximumFractionDigits: 2 })
/** 12500.5 as "12,500.5" (Latin digits, like the factory's papers). */
export const num = (n: number) => nf.format(n)

const moneyFormat = new Intl.NumberFormat('ar-EG-u-nu-latn', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** An amount of money, always with two decimals: 4411.8 as "4,411.80" (so a missing digit is never misread). */
export const money = (n: number) => moneyFormat.format(n)

/** YYYY-MM-DD as DD-MM-YYYY. */
export const dateText = (iso: string) => iso.split('-').reverse().join('-')

/** Today as YYYY-MM-DD in the local time zone (what <input type="date"> and the database use). */
export const todayISO = () => new Date().toLocaleDateString('en-CA')

/** A form text box value as the database wants it: trimmed, and empty as null. */
export const textOrNull = (v: string) => v.trim() || null

/** Arabic-Indic (١٢٣) and Persian (۱۲۳) digits as Latin ones, the Arabic decimal mark as ".", the Arabic thousands mark dropped. */
export const latinDigits = (v: string) =>
  v
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, '.')
    .replace(/٬/g, '')

/** A form number box value, typed with any kind of digits: a finite number, or null when empty or not a number. */
export const numberOrNull = (v: string) => {
  const t = latinDigits(v).trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** "v.12 · 20-12-2026": the build's version number and the day it was made, so anyone can tell which version they run. */
export const versionText = () =>
  `v.${import.meta.env.VITE_APP_VERSION ?? 'dev'} · ${dateText(import.meta.env.VITE_APP_BUILT ?? todayISO())}`
