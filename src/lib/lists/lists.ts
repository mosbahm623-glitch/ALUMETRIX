import { supabase } from '../supabase'
import { textOrNull } from '../core/format'

/** The simple lists a factory edits: material families, item categories, units, colours, suppliers, product types, opening methods and component types. */
export type ListName =
  | 'material_families'
  | 'item_categories'
  | 'units'
  | 'colors'
  | 'suppliers'
  | 'product_types'
  | 'opening_types'
  | 'component_types'
export type ListEntry = { id: string; name: string; sort: number; is_active: boolean }

export const LIST_TITLE: Record<ListName, string> = {
  material_families: 'أنواع الخامة',
  item_categories: 'تصنيفات الأصناف',
  units: 'الوحدات',
  colors: 'الألوان',
  suppliers: 'الموردين',
  product_types: 'أنواع المنتج',
  component_types: 'أنواع مكونات الموديل',
  opening_types: 'طرق الفتح',
}

export const fetchList = (list: ListName) =>
  supabase.from(list).select('id,name,sort,is_active').order('sort').order('name').returns<ListEntry[]>()

/** The units list, as one stable function so a page can hand it straight to `useAsync`. */
export const fetchUnits = () => fetchList('units')

/** A new entry, or (with id) a rename / stop / restart. Entries are stopped, not deleted. */
export function saveEntry(list: ListName, row: { name: string; is_active?: boolean }, id?: string) {
  const name = textOrNull(row.name)
  if (!name) return Promise.resolve({ error: { message: 'name' } })
  const body = { ...row, name }
  return Promise.resolve(id ? supabase.from(list).update(body).eq('id', id) : supabase.from(list).insert(body))
}

/** Removes an entry nobody uses. Fails (foreign key, code 23503) when something still points at it: stop it instead. */
export const deleteEntry = (list: ListName, id: string) => supabase.from(list).delete().eq('id', id)

/** The entries to pick from: the active ones, plus the one already chosen even if it has since been stopped. */
export const choices = (entries: ListEntry[] | null, chosen?: string) =>
  (entries ?? []).filter((e) => e.is_active || e.id === chosen)
