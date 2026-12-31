import { latinDigits } from './format'

/** Text as it is compared: the letters people write in more than one way count as one, and so do Arabic digits. */
const plain = (v: string) =>
  latinDigits(v)
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')

/** Whether every word typed is found somewhere in the fields. An empty search finds everything. */
export function matches(typed: string, fields: (string | number | null)[]): boolean {
  const text = plain(fields.filter((f) => f !== null).join(' '))
  return plain(typed)
    .split(/\s+/)
    .every((word) => text.includes(word))
}
