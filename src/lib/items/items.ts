import { supabase } from '../supabase'
import { money, numberOrNull, textOrNull } from '../core/format'

export type Item = {
  id: string
  code: string
  name: string
  category_id: string
  category_name: string
  category_sort: number
  purchase_unit_id: string
  purchase_unit: string
  usage_unit_id: string
  usage_unit: string
  conversion_factor: number
  bar_length_mm: number | null
  weight_kg_per_m: number | null
  is_active: boolean
  current_price: number | null
  price_from: string | null
  /** the colour that price is for, and whether it is the base colour (empty for an item not priced by colour) */
  price_color: string | null
  price_is_base: boolean | null
  system_count: number
  price_varies_by_color: boolean
  default_supplier_id: string | null
  missing_colors: number
}
export type ItemForm = {
  name: string
  categoryId: string
  purchaseUnitId: string
  usageUnitId: string
  factor: string
  barLength: string
  weight: string
  isActive: boolean
  variesByColor: boolean
  defaultSupplierId: string
}
type ItemRow = {
  name: string
  category_id: string
  purchase_unit_id: string
  usage_unit_id: string
  conversion_factor: number
  bar_length_mm: number | null
  weight_kg_per_m: number | null
  is_active: boolean
  price_varies_by_color: boolean
  default_supplier_id: string | null
}

export const fetchItems = () =>
  supabase
    .from('material_list')
    .select(
      'id,code,name,category_id,category_name,category_sort,purchase_unit_id,purchase_unit,usage_unit_id,usage_unit,conversion_factor,bar_length_mm,weight_kg_per_m,is_active,current_price,price_from,price_color,price_is_base,system_count,price_varies_by_color,default_supplier_id,missing_colors',
    )
    .order('category_sort')
    .order('code')
    .returns<Item[]>()

export const emptyItemForm = (item?: Item): ItemForm => ({
  name: item?.name ?? '',
  categoryId: item?.category_id ?? '',
  purchaseUnitId: item?.purchase_unit_id ?? '',
  usageUnitId: item?.usage_unit_id ?? '',
  factor: item?.conversion_factor.toString() ?? '1',
  barLength: item?.bar_length_mm?.toString() ?? '',
  weight: item?.weight_kg_per_m?.toString() ?? '',
  isActive: item?.is_active ?? true,
  variesByColor: item?.price_varies_by_color ?? false,
  defaultSupplierId: item?.default_supplier_id ?? '',
})

/** The form as the database row, or an error message to show. The code is not in it: the database gives it on saving. */
export function itemRow(form: ItemForm): { error: string } | { row: ItemRow } {
  const name = form.name.trim()
  const factor = numberOrNull(form.factor)
  const bar = numberOrNull(form.barLength)
  const weight = numberOrNull(form.weight)
  if (!name) return { error: 'اكتب اسم الصنف' }
  if (!form.categoryId) return { error: 'اختار التصنيف' }
  if (!form.purchaseUnitId) return { error: 'اختار وحدة الشراء' }
  if (!form.usageUnitId) return { error: 'اختار وحدة الاستخدام' }
  if (factor === null || factor <= 0) return { error: 'معامل التحويل لازم يكون رقم أكبر من صفر' }
  if (form.barLength.trim() && (bar === null || bar <= 0 || !Number.isInteger(bar)))
    return { error: 'طول العود لازم يكون رقم صحيح بالمللي' }
  if (form.weight.trim() && (weight === null || weight <= 0)) return { error: 'وزن المتر لازم يكون رقم' }
  return {
    row: {
      name,
      category_id: form.categoryId,
      purchase_unit_id: form.purchaseUnitId,
      usage_unit_id: form.usageUnitId,
      conversion_factor: factor,
      bar_length_mm: bar,
      weight_kg_per_m: weight,
      is_active: form.isActive,
      price_varies_by_color: form.variesByColor,
      default_supplier_id: form.defaultSupplierId || null,
    },
  }
}

/** The heading of the price in the lists of items. */
export const PRICE_TITLE = 'السعر الأساسي'

/** The price of an item in a list ("250.00 / عود") and, for an item priced by colour, which colour it is for. */
export function listPrice(i: Pick<Item, 'current_price' | 'purchase_unit' | 'price_color' | 'price_is_base'>) {
  if (i.current_price === null) return null
  return {
    text: `${money(i.current_price)} / ${i.purchase_unit}`,
    note: i.price_color && (i.price_is_base ? i.price_color : `أقل سعر: ${i.price_color}`),
  }
}

/** What to tell the person when an item can't be saved, from the database's reason. */
export const itemErrorText = (message: string) =>
  message.includes('no code prefix')
    ? 'التصنيف ده مالوش بادئة أكواد. حددها من الإعدادات، تصنيفات الأصناف.'
    : 'ما اتحفظش، جرّب تاني'

/** A new item (its id comes back), or (with id) a change to an existing one. */
export const saveItem = (row: ItemRow, id?: string) =>
  id
    ? supabase.from('materials').update(row).eq('id', id).select('id').single()
    : supabase.from('materials').insert(row).select('id').single()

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
}
export const fetchCurrentPrices = (itemId: string) =>
  supabase
    .from('current_prices')
    .select(
      'price_id,color_id,color_name,supplier_id,supplier_name,supplier_active,price,includes_tax,tax_name,tax_rate,net_price,valid_from',
    )
    .eq('material_id', itemId)
    .order('color_name')
    .order('supplier_name')
    .returns<CurrentPrice[]>()

type PriceRow = {
  material_id: string
  price: number
  valid_from: string
  note: string | null
  color_id: string | null
  supplier_id: string | null
  includes_tax: boolean
  tax_id: string | null
}
export type PriceForm = {
  price: string
  validFrom: string
  note: string
  colorId: string
  supplierId: string
  includesTax: boolean
  taxId: string
}

export const emptyPriceForm = (validFrom: string): PriceForm => ({
  price: '',
  validFrom,
  note: '',
  colorId: '',
  supplierId: '',
  includesTax: false,
  taxId: '',
})

export function priceRow(
  item: Pick<Item, 'id' | 'price_varies_by_color'>,
  form: PriceForm,
): { error: string } | { row: PriceRow } {
  const price = numberOrNull(form.price)
  if (price === null || price < 0) return { error: 'اكتب السعر' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.validFrom)) return { error: 'اختار تاريخ بداية السعر' }
  if (item.price_varies_by_color && !form.colorId) return { error: 'الصنف ده سعره بيختلف باللون: اختار اللون' }
  if (form.includesTax && !form.taxId) return { error: 'اختار الضريبة اللي جوه السعر' }
  return {
    row: {
      material_id: item.id,
      price,
      valid_from: form.validFrom,
      note: textOrNull(form.note),
      color_id: item.price_varies_by_color ? form.colorId : null,
      supplier_id: form.supplierId || null,
      includes_tax: form.includesTax,
      tax_id: form.includesTax ? form.taxId : null,
    },
  }
}

/**
 * The first price typed in the new-item form (for an item with one price, not by colour): null when left empty, else
 * the same checks as any price. The row's item id is filled in once the item exists.
 */
export function firstPrice(price: string, validFrom: string): { error: string } | { row: PriceRow } | null {
  if (!price.trim()) return null
  return priceRow({ id: '', price_varies_by_color: false }, { ...emptyPriceForm(validFrom), price })
}

/** Prices are only ever added: the old ones stay as they were. */
export const addPrice = (row: PriceRow) => supabase.from('material_prices').insert(row)
