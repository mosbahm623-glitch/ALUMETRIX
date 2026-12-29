import { supabase } from '../supabase'
import { num } from '../core/format'
import { barMetres } from './items'

export type Change = {
  id: number
  action: 'insert' | 'update' | 'delete'
  changes: Record<string, [unknown, unknown]>
  changed_at: string
  changed_by_name: string | null
}

const FIELD: Record<string, string> = {
  code: 'الكود',
  name: 'الاسم',
  category_id: 'التصنيف',
  purchase_unit_id: 'وحدة الشراء',
  usage_unit_id: 'وحدة الاستخدام',
  conversion_factor: 'معامل التحويل',
  bar_length_mm: 'طول العود',
  weight_kg_per_m: 'وزن المتر',
  is_active: 'شغّال',
  maker: 'الشركة المنتجة',
  notes: 'ملاحظات',
  sort: 'الترتيب',
  family_id: 'نوع الخامة',
}

/** Every change made to one row (an item, a system...), newest first: who, when, old and new value. */
export const fetchChanges = (rowId: string) =>
  supabase
    .from('change_log_list')
    .select('id,action,changes,changed_at,changed_by_name')
    .eq('row_id', rowId)
    .order('changed_at', { ascending: false })
    .returns<Change[]>()

const show = (v: unknown) =>
  v === null || v === undefined || v === '' ? '—' : typeof v === 'number' ? num(v) : String(v)

const showField = (field: string, v: unknown) =>
  field === 'bar_length_mm' && typeof v === 'number' ? `${barMetres(v)} متر` : show(v)

/** One line per changed field: "الاسم: قديم ← جديد". Links to lists (ids) are left out: a name is shown by its own entry. */
export function changeLines(c: Pick<Change, 'changes'>): string[] {
  return Object.entries(c.changes)
    .filter(([k]) => k in FIELD && !k.endsWith('_id'))
    .map(([k, [from, to]]) => `${FIELD[k]}: ${showField(k, from)} ← ${showField(k, to)}`)
}
