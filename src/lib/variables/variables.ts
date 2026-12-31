import { supabase } from '../supabase'
import type {
  ModelSnapshot,
  SizeRole,
  ValueArg,
  VariableInsert,
  VariableKind,
  VariableRow,
  VariableScope,
  VariableSource,
} from '../database.variables'
import { numberOrNull, textOrNull } from '../core/format'

export type Variable = Omit<VariableRow, 'company_id' | 'created_at'>
export type VariableOption = { id: string; variable_id: string; name: string; sort: number; is_active: boolean }

export const KIND_TITLE: Record<VariableKind, string> = {
  number: 'رقم',
  text: 'نص',
  choice: 'اختيار من قائمة',
  yes_no: 'نعم / لا',
}
export const SOURCE_TITLE: Record<VariableSource, string> = {
  fixed: 'قيمة ثابتة في الموديل',
  input: 'بتتحدد مع كل عرض سعر (رقم في حدود الموديل، أو اختيار)',
}
export const SIZE_ROLE_TITLE: Record<SizeRole, string> = { width: 'عرض الشباك', height: 'ارتفاع الشباك' }

const COLUMNS =
  'id,scope,component_type_id,name,code,kind,unit_id,source,size_role,product_type_id,opening_type_id,is_required,sort,is_active'

export const fetchVariables = () =>
  supabase.from('variable_definitions').select(COLUMNS).order('sort').order('name').returns<Variable[]>()

export const fetchOptions = () =>
  supabase
    .from('variable_options')
    .select('id,variable_id,name,sort,is_active')
    .order('sort')
    .order('name')
    .returns<VariableOption[]>()

/** What the variable form holds, as typed. */
export type VariableForm = {
  scope: VariableScope
  componentTypeId: string
  name: string
  code: string
  kind: VariableKind
  unitId: string
  source: VariableSource
  sizeRole: SizeRole | ''
  productTypeId: string
  openingTypeId: string
  isRequired: boolean
  isActive: boolean
}

export const emptyVariableForm = (scope: VariableScope, componentTypeId = '', v?: Variable): VariableForm => ({
  scope,
  componentTypeId: v?.component_type_id ?? componentTypeId,
  name: v?.name ?? '',
  code: v?.code ?? '',
  kind: v?.kind ?? 'number',
  unitId: v?.unit_id ?? '',
  source: v?.source ?? 'fixed',
  sizeRole: v?.size_role ?? '',
  productTypeId: v?.product_type_id ?? '',
  openingTypeId: v?.opening_type_id ?? '',
  isRequired: v?.is_required ?? false,
  isActive: v?.is_active ?? true,
})

/** The form as the database row, or an error message to show. Same rules the database checks. */
export function variableRow(form: VariableForm): { error: string } | { row: VariableInsert } {
  const name = form.name.trim()
  const code = form.code.trim()
  if (!name) return { error: 'اكتب اسم المتغير' }
  if (!/^[a-z][a-z0-9_]{0,39}$/.test(code)) return { error: 'الكود حروف إنجليزي صغيرة وأرقام و _ وبيبدأ بحرف' }
  if (form.scope === 'component' && !form.componentTypeId) return { error: 'اختار نوع المكوّن' }
  const model = form.scope === 'model'
  const input = model && form.source === 'input'
  if (input && form.kind !== 'number' && form.kind !== 'choice')
    return { error: 'المتغير اللي بيتحدد مع العرض لازم يكون رقم أو اختيار من قائمة' }
  return {
    row: {
      scope: form.scope,
      component_type_id: model ? null : form.componentTypeId,
      name,
      code,
      kind: form.kind,
      unit_id: form.kind === 'number' ? form.unitId || null : null,
      source: model ? form.source : 'fixed',
      size_role: input && form.kind === 'number' ? form.sizeRole || null : null,
      product_type_id: model ? form.productTypeId || null : null,
      opening_type_id: model ? form.openingTypeId || null : null,
      is_required: form.isRequired,
      is_active: form.isActive,
    },
  }
}

export function saveVariable(row: VariableInsert, id?: string) {
  return Promise.resolve(
    id
      ? supabase.from('variable_definitions').update(row).eq('id', id)
      : supabase.from('variable_definitions').insert(row),
  )
}

/** Fails (foreign key, code 23503) when anything holds a value for it: stop it instead. */
export const deleteVariable = (id: string) => supabase.from('variable_definitions').delete().eq('id', id)

export function saveOption(variableId: string, name: string, id?: string, isActive?: boolean) {
  const clean = textOrNull(name)
  if (!clean) return Promise.resolve({ error: { message: 'name', code: undefined as string | undefined } })
  const body = { variable_id: variableId, name: clean, ...(isActive === undefined ? {} : { is_active: isActive }) }
  return Promise.resolve(
    id ? supabase.from('variable_options').update(body).eq('id', id) : supabase.from('variable_options').insert(body),
  )
}

/** Fails (foreign key, code 23503) when a value uses the option: stop it instead. */
export const deleteOption = (id: string) => supabase.from('variable_options').delete().eq('id', id)

/** The active variables of one kind of owner that apply: the model's own product type and opening method, or a component type. */
export const variablesForModel = (
  all: Variable[] | null,
  model: { productTypeId: string; openingTypeId: string },
  has: (id: string) => boolean = () => false,
) =>
  (all ?? []).filter(
    (v) =>
      v.scope === 'model' &&
      (v.is_active || has(v.id)) &&
      (!v.product_type_id || v.product_type_id === model.productTypeId) &&
      (!v.opening_type_id || v.opening_type_id === model.openingTypeId),
  )

export const variablesForComponent = (all: Variable[] | null, typeId: string, has: (id: string) => boolean) =>
  (all ?? []).filter((v) => v.scope === 'component' && v.component_type_id === typeId && (v.is_active || has(v.id)))

/** One typed entry: a value, or (for a model input variable) its lowest and highest allowed. */
export type VarEntry = { value: string; min: string; max: string }
export type VarValues = Record<string, VarEntry>
const emptyEntry: VarEntry = { value: '', min: '', max: '' }
export const entryOf = (values: VarValues, id: string) => values[id] ?? emptyEntry

/** The value as shown: a choice stores the option's id, so its name is looked up. */
export function shownValue(v: Variable, value: string, options: VariableOption[] | null): string {
  if (v.kind === 'yes_no') return value === 'true' ? 'نعم' : 'لا'
  if (v.kind === 'choice') return (options ?? []).find((o) => o.id === value)?.name ?? value
  return value
}

/** "100 – 300" / "من 100" / "حتى 300" / "" for one allowed range. */
export function rangeText(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${min} – ${max}`
  if (min !== null) return `من ${min}`
  if (max !== null) return `حتى ${max}`
  return ''
}

/** The values to save for a model (fixed values and input limits), or an error message to show. */
export function modelValueArgs(vars: Variable[], values: VarValues): { error: string } | { args: ValueArg[] } {
  const args: ValueArg[] = []
  for (const v of vars) {
    const e = entryOf(values, v.id)
    if (v.source === 'input') {
      const [min, max] = [e.min, e.max].map((t) => (t.trim() ? numberOrNull(t) : null))
      if ((e.min.trim() && min === null) || (e.max.trim() && max === null))
        return { error: `"${v.name}": الحدود لازم تكون أرقام` }
      if (min !== null && max !== null && min > max) return { error: `"${v.name}": الحد الأدنى أكبر من الأقصى` }
      if (min !== null || max !== null)
        args.push({ variable_id: v.id, ...(min !== null && { min }), ...(max !== null && { max }) })
      continue
    }
    const error = valueError(v, e.value)
    if (error) return { error }
    if (e.value.trim()) args.push({ variable_id: v.id, value: e.value.trim() })
  }
  return { args }
}

/** The values to save for a component or a quote's inputs, or an error message to show. */
export function plainValueArgs(vars: Variable[], values: VarValues): { error: string } | { args: ValueArg[] } {
  const args: ValueArg[] = []
  for (const v of vars) {
    const value = entryOf(values, v.id).value.trim()
    const error = valueError(v, value)
    if (error) return { error }
    if (value) args.push({ variable_id: v.id, value })
  }
  return { args }
}

function valueError(v: Variable, text: string): string | null {
  if (!text.trim()) return v.is_required ? `"${v.name}" مطلوب` : null
  if (v.kind === 'number' && numberOrNull(text) === null) return `"${v.name}" لازم يكون رقم`
  return null
}

/** What the database holds for the models' variables. */
export type ModelVariableValue = {
  model_id: string
  variable_id: string
  value: string | null
  min_value: number | null
  max_value: number | null
}
export const fetchModelVariables = () =>
  supabase
    .from('model_variables')
    .select('model_id,variable_id,value,min_value,max_value')
    .returns<ModelVariableValue[]>()

/** One model's saved values as typed entries. */
export const modelEntries = (rows: ModelVariableValue[] | null, modelId: string): VarValues =>
  Object.fromEntries(
    (rows ?? [])
      .filter((r) => r.model_id === modelId)
      .map((r) => [
        r.variable_id,
        {
          value: r.value ?? '',
          min: r.min_value === null ? '' : String(r.min_value),
          max: r.max_value === null ? '' : String(r.max_value),
        },
      ]),
  )

/** "عدد الضلف: 2 · العرض: 100 – 300 سم" for the variables a model holds. */
export function modelSummary(
  rows: ModelVariableValue[] | null,
  modelId: string,
  variables: Variable[] | null,
  options: VariableOption[] | null,
  units: { id: string; name: string }[] | null,
): string {
  return (variables ?? [])
    .flatMap((v) => {
      const r = (rows ?? []).find((x) => x.model_id === modelId && x.variable_id === v.id)
      if (!r) return []
      const unit = (units ?? []).find((u) => u.id === v.unit_id)?.name
      const shown = v.source === 'input' ? rangeText(r.min_value, r.max_value) : shownValue(v, r.value ?? '', options)
      return shown ? [`${v.name}: ${shown}${unit ? ` ${unit}` : ''}`] : []
    })
    .join(' · ')
}

export const saveModelVariables = (modelId: string, args: ValueArg[]) =>
  supabase.rpc('save_model_variables', { p_model: modelId, p_values: args })

export const fetchQuoteInputs = (quoteId: string) =>
  supabase
    .from('quote_input_values')
    .select('variable_id,value')
    .eq('quote_id', quoteId)
    .returns<{ variable_id: string; value: string }[]>()

export const saveQuoteInputs = (quoteId: string, args: ValueArg[]) =>
  supabase.rpc('save_quote_inputs', { p_quote: quoteId, p_values: args })

/** A draft quote takes a fresh copy of its model. */
export const refreshQuoteModel = (quoteId: string) => supabase.rpc('refresh_quote_model', { p_quote: quoteId })

const unitText = (unit: string | null) => (unit ? ` ${unit}` : '')

/** The frozen model of a quote as lines to show: each variable with its value (or its limits), then each component. */
export function snapshotLines(
  snapshot: ModelSnapshot,
  inputs: { variable_id: string; value: string }[] | null,
): { label: string; text: string }[] {
  const variables = snapshot.variables.map((v) => {
    if (v.source === 'input') {
      const kept = (inputs ?? []).find((i) => i.variable_id === v.variable_id)?.value
      const typed = v.kind === 'choice' ? v.options?.find((o) => o.id === kept)?.name : kept
      const limits = rangeText(v.min, v.max)
      const parts = [
        typed ? `${typed}${unitText(v.unit)}` : null,
        limits ? `الحدود ${limits}${unitText(v.unit)}` : null,
      ]
      return { label: v.name, text: parts.filter(Boolean).join(' · ') }
    }
    const value = v.kind === 'yes_no' ? (v.value === 'true' ? 'نعم' : 'لا') : (v.value ?? '')
    return { label: v.name, text: `${value}${v.kind === 'number' ? unitText(v.unit) : ''}` }
  })
  const components = snapshot.components.map((c) => ({
    label: `${c.type.name}${c.code ? ` [${c.code}]` : ''}`,
    text: [
      c.item ? `${c.item.code} - ${c.item.name}` : null,
      c.quantity ? `الكمية: ${c.quantity}` : null,
      ...c.values.map(
        (x) =>
          `${x.name}: ${x.kind === 'yes_no' ? (x.value === 'true' ? 'نعم' : 'لا') : x.value}${x.kind === 'number' ? unitText(x.unit) : ''}`,
      ),
      c.notes,
    ]
      .filter(Boolean)
      .join(' · '),
  }))
  return [...variables, ...components]
}
