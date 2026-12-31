import { supabase } from '../supabase'
import type { ModelComponentListRow, SaveComponentArgs } from '../database.components'
import { textOrNull } from '../core/format'
import { formulaError, type FormulaVar } from '../core/formula'
import { plainValueArgs, shownValue, type VarValues, type Variable, type VariableOption } from '../variables/variables'

export type ModelComponent = ModelComponentListRow

export const fetchComponents = (modelId: string) =>
  supabase
    .from('model_component_list')
    .select(
      'id,model_id,code,component_type_id,component_type_name,material_id,material_code,material_name,notes,values,quantity,only_option_id',
    )
    .eq('model_id', modelId)
    .order('component_type_name')
    .returns<ModelComponent[]>()

export type ComponentForm = {
  typeId: string
  materialId: string
  code: string
  notes: string
  /** for one window: a number or a formula */
  quantity: string
  /** the option it is counted for only, or '' for always */
  onlyOptionId: string
  /** variable id -> the text typed */
  values: VarValues
}

export const emptyComponentForm = (c?: ModelComponent): ComponentForm => ({
  typeId: c?.component_type_id ?? '',
  materialId: c?.material_id ?? '',
  code: c?.code ?? '',
  notes: c?.notes ?? '',
  quantity: c?.quantity ?? '',
  onlyOptionId: c?.only_option_id ?? '',
  values: Object.fromEntries((c?.values ?? []).map((v) => [v.variable_id, { value: v.value, min: '', max: '' }])),
})

/** The save call's arguments, or an error message to show. Same rules the database checks. */
export function componentArgs(
  form: ComponentForm,
  modelId: string,
  variables: Variable[],
  /** the numbers its quantity may use */
  formulaVars: FormulaVar[],
  id?: string,
): { error: string } | { args: SaveComponentArgs } {
  if (!form.typeId) return { error: 'اختار نوع المكوّن' }
  const code = form.code.trim()
  if (code && !/^[a-z][a-z0-9_]{0,39}$/.test(code)) return { error: 'كود المكوّن حروف إنجليزي صغيرة وأرقام و _' }
  const quantity = form.quantity.trim()
  const wrong = quantity ? formulaError(quantity, formulaVars) : null
  if (wrong) return { error: `الكمية: ${wrong}` }
  const built = plainValueArgs(variables, form.values)
  if ('error' in built) return built
  return {
    args: {
      p_id: id ?? null,
      p_model: modelId,
      p_type: form.typeId,
      p_material: form.materialId || null,
      p_notes: textOrNull(form.notes),
      p_values: built.args.map((a) => ({ variable_id: a.variable_id, value: a.value ?? '' })),
      p_code: code || null,
      p_quantity: quantity || null,
      p_only_option: form.onlyOptionId || null,
    },
  }
}

export const saveComponent = (args: SaveComponentArgs) => supabase.rpc('save_model_component', args)

export const deleteComponent = (id: string) => supabase.from('model_components').delete().eq('id', id)

/** "سمك: 6 · تشطيب: مط" for one component, naming each value by its variable. */
export const valuesText = (c: ModelComponent, variables: Variable[] | null, options: VariableOption[] | null) =>
  c.values
    .map((v) => {
      const d = (variables ?? []).find((x) => x.id === v.variable_id)
      return `${d?.name ?? ''}: ${d ? shownValue(d, v.value, options) : v.value}`
    })
    .join(' · ')
