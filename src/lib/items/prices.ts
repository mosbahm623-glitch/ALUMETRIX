import { supabase } from '../supabase'
import { numberOrNull, textOrNull } from '../core/format'

export type Price = {
  id: string
  price: number
  valid_from: string
  note: string | null
  created_at: string
  color_id: string | null
  supplier_id: string | null
  includes_tax: boolean
  tax_id: string | null
}

/** Every price the item ever had, newest first. */
export const fetchPrices = (itemId: string) =>
  supabase
    .from('material_prices')
    .select('id,price,valid_from,note,created_at,color_id,supplier_id,includes_tax,tax_id')
    .eq('material_id', itemId)
    .order('valid_from', { ascending: false })
    .order('created_at', { ascending: false })
    .returns<Price[]>()

/** The price in force today for every colour and supplier of the item. */
export type CurrentPrice = {
  price_id: string
  color_id: string | null
  color_name: string | null
  supplier_id: string | null
  supplier_name: string | null
  supplier_active: boolean | null
  price: number
  includes_tax: boolean
  tax_name: string | null
  tax_rate: number
  net_price: number
  valid_from: string
  note: string | null
}
export const fetchCurrentPrices = (itemId: string) =>
  supabase
    .from('current_prices')
    .select(
      'price_id,color_id,color_name,supplier_id,supplier_name,supplier_active,price,includes_tax,tax_name,tax_rate,net_price,valid_from,note',
    )
    .eq('material_id', itemId)
    .order('color_name')
    .order('supplier_name')
    .returns<CurrentPrice[]>()

/** The prices that are not in force now: replaced by a newer one, or starting later. So no price is listed twice. */
export const otherPrices = (all: Price[], current: Pick<CurrentPrice, 'price_id'>[]) =>
  all.filter((p) => !current.some((c) => c.price_id === p.id))

/** One new price, before it is tied to its item. */
export type PriceRow = {
  price: number
  valid_from: string
  note: string | null
  color_id: string | null
  supplier_id: string | null
  includes_tax: boolean
  tax_id: string | null
}

/** Prices typed together: one for each colour (by colour id), or one alone under ONE_PRICE; the rest is shared. */
export type PriceForm = {
  prices: Record<string, string>
  validFrom: string
  note: string
  supplierId: string
  includesTax: boolean
  taxId: string
}
export const ONE_PRICE = ''

export const emptyPriceForm = (validFrom: string): PriceForm => ({
  prices: {},
  validFrom,
  note: '',
  supplierId: '',
  includesTax: false,
  taxId: '',
})

/** The form as rows (a colour left empty has none), or an error message to show. Same rules the database checks. */
export function priceRows(variesByColor: boolean, form: PriceForm): { error: string } | { rows: PriceRow[] } {
  const typed = Object.entries(form.prices).filter(([key, v]) => (key === ONE_PRICE) !== variesByColor && v.trim())
  if (typed.length === 0) return { error: variesByColor ? 'اكتب سعر لون واحد على الأقل' : 'اكتب السعر' }
  const numbers = typed.map(([key, v]) => ({ key, price: numberOrNull(v) }))
  if (numbers.some((n) => n.price === null || n.price < 0)) return { error: 'السعر لازم يكون رقم' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.validFrom)) return { error: 'اختار تاريخ بداية السعر' }
  if (form.includesTax && !form.taxId) return { error: 'اختار الضريبة اللي جوه السعر' }
  return {
    rows: numbers.map((n) => ({
      price: n.price!,
      valid_from: form.validFrom,
      note: textOrNull(form.note),
      color_id: variesByColor ? n.key : null,
      supplier_id: form.supplierId || null,
      includes_tax: form.includesTax,
      tax_id: form.includesTax ? form.taxId : null,
    })),
  }
}

/** Prices are only ever added: the old ones stay as they were. The rows are saved together or not at all. */
export const addPrices = (itemId: string, rows: PriceRow[]) =>
  supabase.from('material_prices').insert(rows.map((r) => ({ ...r, material_id: itemId })))
