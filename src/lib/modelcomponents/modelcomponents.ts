import { supabase } from '../supabase'
import type {
  ComponentPropertyInsert,
  ComponentPropertyRow,
  ComponentValue,
  ModelComponentListRow,
  PropertyKind,
  SaveComponentArgs,
} from '../database.components'
import { numberOrNull, textOrNull } from '../core/format'

export type ComponentProperty = Pick<
  ComponentPropertyRow,
  'id' | 'component_type_id' | 'name' | 'kind' | 'sort' | 'is_active'
>
export type ModelComponent = ModelComponentListRow

export const KIND_TITLE: Record<PropertyKind, string> = { text: 'نص', number: 'رقم' }

export const fetchProperties = () =>
  supabase
    .from('component_properties')
    .select('id,component_type_id,name,kind,sort,is_active')
    .order('sort')
    .order('name')
    .returns<ComponentProperty[]>()

/** A new property, or (with id) a rename / change of kind / stop / restart. */
export function saveProperty(row: ComponentPropertyInsert, id?: string) {
  const name = textOrNull(row.name)
  if (!name) return Promise.resolve({ error: { message: 'name', code: undefined as string | undefined } })
  const body = { ...row, name }
  return Promise.resolve(
    id
      ? supabase.from('component_properties').update(body).eq('id', id)
      : supabase.from('component_properties').insert(body),
  )
}

/** Fails (foreign key, code 23503) when a component holds a value for it: stop it instead. */
export const deleteProperty = (id: string) => supabase.from('component_properties').delete().eq('id', id)

export const fetchComponents = (modelId: string) =>
  supabase
    .from('model_component_list')
    .select('id,model_id,component_type_id,component_type_name,material_id,material_code,material_name,notes,values')
    .eq('model_id', modelId)
    .order('component_type_name')
    .returns<ModelComponent[]>()

export type ComponentForm = {
  typeId: string
  materialId: string
  notes: string
  /** property id -> the text typed */
  values: Record<string, string>
}

export const emptyComponentForm = (c?: ModelComponent): ComponentForm => ({
  typeId: c?.component_type_id ?? '',
  materialId: c?.material_id ?? '',
  notes: c?.notes ?? '',
  values: Object.fromEntries((c?.values ?? []).map((v) => [v.property_id, v.value])),
})

/** The properties that apply to a type (the active ones, and any that already hold a value). */
export const propertiesOf = (all: ComponentProperty[] | null, typeId: string, form?: ComponentForm) =>
  (all ?? []).filter((p) => p.component_type_id === typeId && (p.is_active || form?.values[p.id]?.trim()))

/** The save call's arguments, or an error message to show. Same rules the database checks. */
export function componentArgs(
  form: ComponentForm,
  modelId: string,
  properties: ComponentProperty[],
  id?: string,
): { error: string } | { args: SaveComponentArgs } {
  if (!form.typeId) return { error: 'اختار نوع المكوّن' }
  const values: ComponentValue[] = []
  for (const p of properties) {
    const value = (form.values[p.id] ?? '').trim()
    if (!value) continue
    if (p.kind === 'number' && numberOrNull(value) === null) return { error: `"${p.name}" لازم يكون رقم` }
    values.push({ property_id: p.id, value })
  }
  return {
    args: {
      p_id: id ?? null,
      p_model: modelId,
      p_type: form.typeId,
      p_material: form.materialId || null,
      p_notes: textOrNull(form.notes),
      p_values: values,
    },
  }
}

export const saveComponent = (args: SaveComponentArgs) => supabase.rpc('save_model_component', args)

export const deleteComponent = (id: string) => supabase.from('model_components').delete().eq('id', id)

/** "سمك: 6 · تشطيب: مط" for one component, naming each value by its property. */
export const valuesText = (c: ModelComponent, properties: ComponentProperty[] | null) =>
  c.values.map((v) => `${(properties ?? []).find((p) => p.id === v.property_id)?.name ?? ''}: ${v.value}`).join(' · ')
