import { supabase } from '../supabase'
import type { ModelInsert } from '../database.models'
import { textOrNull } from '../core/format'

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
  description: string | null
  is_active: boolean
  quote_count: number
}

export type ModelForm = {
  systemId: string
  productTypeId: string
  openingTypeId: string
  name: string
  description: string
  isActive: boolean
}

export const fetchModels = () =>
  supabase
    .from('model_list')
    .select(
      'id,system_id,system_name,family_name,product_type_id,product_type_name,opening_type_id,opening_type_name,name,description,is_active,quote_count',
    )
    .order('product_type_name')
    .order('name')
    .returns<Model[]>()

export const emptyModelForm = (m?: Model): ModelForm => ({
  systemId: m?.system_id ?? '',
  productTypeId: m?.product_type_id ?? '',
  openingTypeId: m?.opening_type_id ?? '',
  name: m?.name ?? '',
  description: m?.description ?? '',
  isActive: m?.is_active ?? true,
})

/** The form as the database row, or an error message to show. Same rules the database checks. */
export function modelRow(form: ModelForm): { error: string } | { row: ModelInsert } {
  const name = form.name.trim()
  if (!form.systemId) return { error: 'اختار نظام القطاعات' }
  if (!form.productTypeId) return { error: 'اختار نوع المنتج' }
  if (!form.openingTypeId) return { error: 'اختار طريقة الفتح' }
  if (!name) return { error: 'اكتب اسم الموديل' }
  return {
    row: {
      system_id: form.systemId,
      product_type_id: form.productTypeId,
      opening_type_id: form.openingTypeId,
      name,
      description: textOrNull(form.description),
      is_active: form.isActive,
    },
  }
}

/** Saves the model and gives back its id (a new model's variables are saved against it next). */
export const saveModel = (row: ModelInsert, id?: string) =>
  id
    ? supabase.from('window_models').update(row).eq('id', id).select('id').single()
    : supabase.from('window_models').insert(row).select('id').single()

/** A new model with the same system, variables, components and formulas, under a name of its own. */
export const copyModel = (id: string, name: string) => supabase.rpc('copy_model', { p_model: id, p_name: name })

/** The first free name for a copy: "جرار (نسخة)", then "جرار (نسخة 2)". */
export function copyName(name: string, taken: string[]): string {
  let copy = `${name} (نسخة)`
  for (let n = 2; taken.includes(copy); n++) copy = `${name} (نسخة ${n})`
  return copy
}

/** Fails (foreign key, code 23503) when a quote uses the model: stop it instead. */
export const deleteModel = (id: string) => supabase.from('window_models').delete().eq('id', id)
