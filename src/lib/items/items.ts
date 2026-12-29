import { supabase } from '../supabase'
import { money, numberOrNull } from '../core/format'
import type { PriceRow } from './prices'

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
  /** how many usage units are in one it is bought in; empty: not set yet, and the item stays out of quotes */
  conversion_factor: number | null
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
/** Bars are kept in millimetres and shown and typed in metres: 5800 as "5.8". */
export const barMetres = (mm: number) => String(mm / 1000)

export type ItemForm = {
  name: string
  categoryId: string
  purchaseUnitId: string
  /** used in another unit than the one it is bought in: only then are the usage unit and the factor asked for */
  otherUnit: boolean
  usageUnitId: string
  factor: string
  /** in metres */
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
  conversion_factor: number | null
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
  otherUnit: item ? item.usage_unit_id !== item.purchase_unit_id || item.conversion_factor !== 1 : false,
  usageUnitId: item?.usage_unit_id ?? '',
  factor: item?.conversion_factor?.toString() ?? '',
  barLength: item?.bar_length_mm ? barMetres(item.bar_length_mm) : '',
  weight: item?.weight_kg_per_m?.toString() ?? '',
  isActive: item?.is_active ?? true,
  variesByColor: item?.price_varies_by_color ?? false,
  defaultSupplierId: item?.default_supplier_id ?? '',
})

/**
 * The form as the database row, or an error message to show. The code is not in it: the database gives it on
 * saving. `hasBar`: the category's items are bars; the bar length and weight of any other item are left empty.
 */
export function itemRow(form: ItemForm, hasBar: boolean): { error: string } | { row: ItemRow } {
  const name = form.name.trim()
  const factor = form.otherUnit ? numberOrNull(form.factor) : 1
  const metres = hasBar ? numberOrNull(form.barLength) : null
  const bar = metres === null ? null : Math.round(metres * 1000)
  const weight = hasBar ? numberOrNull(form.weight) : null
  if (!name) return { error: 'اكتب اسم الصنف' }
  if (!form.categoryId) return { error: 'اختار التصنيف' }
  if (!form.purchaseUnitId) return { error: 'اختار الوحدة' }
  if (form.otherUnit && !form.usageUnitId) return { error: 'اختار وحدة الاستخدام' }
  // left empty it waits for its factor, but only between two different units
  const waits = form.otherUnit && !form.factor.trim() && form.usageUnitId !== form.purchaseUnitId
  if (!waits && (factor === null || factor <= 0)) return { error: 'معامل التحويل لازم يكون رقم أكبر من صفر' }
  if (hasBar && form.barLength.trim() && (bar === null || bar <= 0))
    return { error: 'طول العود لازم يكون رقم بالمتر، زي 6 أو 5.8' }
  if (hasBar && form.weight.trim() && (weight === null || weight <= 0)) return { error: 'وزن المتر لازم يكون رقم' }
  return {
    row: {
      name,
      category_id: form.categoryId,
      purchase_unit_id: form.purchaseUnitId,
      usage_unit_id: form.otherUnit ? form.usageUnitId : form.purchaseUnitId,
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

/** Shown on an item that can't be on a quote before someone sets its factor. */
export const NO_FACTOR = 'محتاج معامل تحويل'

/** What to tell the person when an item can't be saved, from the database's reason. */
export const itemErrorText = (message: string) =>
  message.includes('no code prefix')
    ? 'التصنيف ده مالوش بادئة أكواد. حددها من الإعدادات، تصنيفات الأصناف.'
    : message.includes('needs a price')
      ? 'اكتب السعر'
      : 'ما اتحفظش، جرّب تاني'

/** A change to an item. Its code is never part of it. */
export const updateItem = (row: ItemRow, id: string) => supabase.from('materials').update(row).eq('id', id)

/** A new item with its prices, and its link to a system if it has one: all saved together or not at all. Gives its code. */
export const createItem = (row: ItemRow, prices: PriceRow[], systemId?: string) =>
  supabase.rpc('create_item', { p_item: row, p_prices: prices, p_system: systemId ?? null })
