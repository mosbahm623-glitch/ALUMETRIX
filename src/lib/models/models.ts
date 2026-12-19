import { supabase } from '../supabase'
import type { ModelInsert } from '../database.models'
import { numberOrNull, textOrNull } from '../core/format'

type Feature = { name: string; value: string }

export type Model = {
  id: string
  system_id: string
  system_name: string
  family_name: string
  product_type_id: string
  product_type_name: string
  opening_type_id: string
  opening_type_name: string
  name: string
  sash_count: number
  description: string | null
  min_width_cm: number | null
  max_width_cm: number | null
  min_height_cm: number | null
  max_height_cm: number | null
  features: Feature[]
  is_active: boolean
  quote_count: number
}

export type ModelForm = {
  systemId: string
  productTypeId: string
  openingTypeId: string
  name: string
  sashCount: string
  description: string
  minWidth: string
  maxWidth: string
  minHeight: string
  maxHeight: string
  features: Feature[]
  isActive: boolean
}

export const fetchModels = () =>
  supabase
    .from('model_list')
    .select(
      'id,system_id,system_name,family_name,product_type_id,product_type_name,opening_type_id,opening_type_name,name,sash_count,description,min_width_cm,max_width_cm,min_height_cm,max_height_cm,features,is_active,quote_count',
    )
    .order('product_type_name')
    .order('name')
    .returns<Model[]>()

const text = (n: number | null) => (n === null ? '' : String(n))

export const emptyModelForm = (m?: Model): ModelForm => ({
  systemId: m?.system_id ?? '',
  productTypeId: m?.product_type_id ?? '',
  openingTypeId: m?.opening_type_id ?? '',
  name: m?.name ?? '',
  sashCount: String(m?.sash_count ?? 1),
  description: m?.description ?? '',
  minWidth: text(m?.min_width_cm ?? null),
  maxWidth: text(m?.max_width_cm ?? null),
  minHeight: text(m?.min_height_cm ?? null),
  maxHeight: text(m?.max_height_cm ?? null),
  features: m?.features ?? [],
  isActive: m?.is_active ?? true,
})

/** A size limit typed in the form: empty is "no limit", otherwise a positive number. */
function limit(v: string): number | null | 'bad' {
  if (!v.trim()) return null
  const n = numberOrNull(v)
  return n === null || n <= 0 ? 'bad' : n
}

/** The form as the database row, or an error message to show. Same rules the database checks. */
export function modelRow(form: ModelForm): { error: string } | { row: ModelInsert } {
  const name = form.name.trim()
  const sashes = numberOrNull(form.sashCount)
  const [minW, maxW, minH, maxH] = [form.minWidth, form.maxWidth, form.minHeight, form.maxHeight].map(limit)
  if (!form.systemId) return { error: 'اختار نظام القطاعات' }
  if (!form.productTypeId) return { error: 'اختار النوع: شباك أو باب' }
  if (!form.openingTypeId) return { error: 'اختار طريقة الفتح' }
  if (!name) return { error: 'اكتب اسم الموديل' }
  if (sashes === null || sashes <= 0 || !Number.isInteger(sashes)) return { error: 'عدد الضلف لازم يكون رقم صحيح' }
  if ([minW, maxW, minH, maxH].includes('bad')) return { error: 'المقاسات لازم تكون أرقام' }
  if (typeof minW === 'number' && typeof maxW === 'number' && minW > maxW) return { error: 'أقل عرض أكبر من أقصى عرض' }
  if (typeof minH === 'number' && typeof maxH === 'number' && minH > maxH)
    return { error: 'أقل ارتفاع أكبر من أقصى ارتفاع' }
  return {
    row: {
      system_id: form.systemId,
      product_type_id: form.productTypeId,
      opening_type_id: form.openingTypeId,
      name,
      sash_count: sashes,
      description: textOrNull(form.description),
      min_width_cm: minW as number | null,
      max_width_cm: maxW as number | null,
      min_height_cm: minH as number | null,
      max_height_cm: maxH as number | null,
      features: form.features
        .map((f) => ({ name: f.name.trim(), value: f.value.trim() }))
        .filter((f) => f.name && f.value),
      is_active: form.isActive,
    },
  }
}

export const saveModel = (row: ModelInsert, id?: string) =>
  id ? supabase.from('window_models').update(row).eq('id', id) : supabase.from('window_models').insert(row)

/** Fails (foreign key, code 23503) when a quote uses the model: stop it instead. */
export const deleteModel = (id: string) => supabase.from('window_models').delete().eq('id', id)

/** "100 – 300 سم" / "من 100 سم" / "حتى 300 سم" / "" for one size range. */
export function rangeText(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${min} – ${max} سم`
  if (min !== null) return `من ${min} سم`
  if (max !== null) return `حتى ${max} سم`
  return ''
}
