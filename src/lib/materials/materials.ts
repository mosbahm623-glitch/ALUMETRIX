import { supabase } from '../supabase'
import { numberOrNull, textOrNull } from '../core/format'

export type Kind = 'profile' | 'glass' | 'accessory'
export type Unit = 'kg' | 'bar' | 'm' | 'm2' | 'piece'

export const KIND_LABEL: Record<Kind, string> = { profile: 'قطاع', glass: 'زجاج', accessory: 'إكسسوار' }
export const UNIT_LABEL: Record<Unit, string> = {
  kg: 'كيلو',
  bar: 'عود',
  m: 'متر',
  m2: 'متر مربع',
  piece: 'قطعة',
}
/** The units that make sense for each kind of material (the price is for one of these). */
export const UNITS_FOR: Record<Kind, Unit[]> = {
  profile: ['kg', 'bar', 'm'],
  glass: ['m2', 'piece'],
  accessory: ['piece', 'm'],
}

export type Material = {
  id: string
  kind: Kind
  code: string
  name: string
  unit: Unit
  bar_length_mm: number | null
  weight_kg_per_m: number | null
  is_active: boolean
  current_price: number | null
  price_from: string | null
}
export type MaterialForm = {
  kind: Kind
  code: string
  name: string
  unit: Unit
  barLength: string
  weight: string
  isActive: boolean
}
type MaterialRow = {
  kind: Kind
  code: string
  name: string
  unit: Unit
  bar_length_mm: number | null
  weight_kg_per_m: number | null
  is_active: boolean
}

export const fetchMaterials = () =>
  supabase
    .from('material_list')
    .select('id,kind,code,name,unit,bar_length_mm,weight_kg_per_m,is_active,current_price,price_from')
    .order('kind')
    .order('code')
    .returns<Material[]>()

/** The form as the database row, or an error message to show. Same rules the database checks. */
export function materialRow(form: MaterialForm): { error: string } | { row: MaterialRow } {
  const code = form.code.trim()
  const name = form.name.trim()
  if (!code) return { error: 'اكتب كود الخامة' }
  if (!name) return { error: 'اكتب اسم الخامة' }
  if (!UNITS_FOR[form.kind].includes(form.unit)) return { error: 'اختار وحدة السعر' }
  const profile = form.kind === 'profile'
  const bar = profile ? numberOrNull(form.barLength) : null
  const weight = profile ? numberOrNull(form.weight) : null
  if (profile && (bar === null || bar <= 0 || !Number.isInteger(bar))) return { error: 'اكتب طول العود بالمللي' }
  if (profile && form.weight.trim() && (weight === null || weight <= 0)) return { error: 'وزن المتر لازم يكون رقم' }
  if (form.unit === 'kg' && weight === null) return { error: 'السعر بالكيلو محتاج وزن المتر' }
  return {
    row: {
      kind: form.kind,
      code,
      name,
      unit: form.unit,
      bar_length_mm: bar,
      weight_kg_per_m: weight,
      is_active: form.isActive,
    },
  }
}

/** A new material, or (with id) a change to an existing one. */
export const saveMaterial = (row: MaterialRow, id?: string) =>
  id ? supabase.from('materials').update(row).eq('id', id) : supabase.from('materials').insert(row)

export type Price = { id: string; price: number; valid_from: string; note: string | null; created_at: string }

/** Every price the material ever had, newest first. */
export const fetchPrices = (materialId: string) =>
  supabase
    .from('material_prices')
    .select('id,price,valid_from,note,created_at')
    .eq('material_id', materialId)
    .order('valid_from', { ascending: false })
    .order('created_at', { ascending: false })
    .returns<Price[]>()

/** The price form as the database row, or an error message to show. */
type PriceRow = { material_id: string; price: number; valid_from: string; note: string | null }

export function priceRow(
  materialId: string,
  form: { price: string; validFrom: string; note: string },
): { error: string } | { row: PriceRow } {
  const price = numberOrNull(form.price)
  if (price === null || price < 0) return { error: 'اكتب السعر' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.validFrom)) return { error: 'اختار تاريخ بداية السعر' }
  return {
    row: { material_id: materialId, price, valid_from: form.validFrom, note: textOrNull(form.note) },
  }
}

/** Prices are only ever added: the old ones stay as they were. */
export const addPrice = (row: PriceRow) => supabase.from('material_prices').insert(row)
