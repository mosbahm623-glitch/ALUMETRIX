// The shape of the variable tables, the frozen model copy and the save calls (split from database.types.ts).
export type VariableKind = 'number' | 'text' | 'choice' | 'yes_no'
export type VariableScope = 'model' | 'component'
export type VariableSource = 'fixed' | 'input'
export type SizeRole = 'width' | 'height'

export type VariableRow = {
  id: string
  company_id: string
  scope: VariableScope
  component_type_id: string | null
  name: string
  code: string
  kind: VariableKind
  unit_id: string | null
  source: VariableSource
  size_role: SizeRole | null
  product_type_id: string | null
  opening_type_id: string | null
  is_required: boolean
  sort: number
  is_active: boolean
  created_at: string
}
export type VariableInsert = Pick<VariableRow, 'scope' | 'name' | 'code' | 'kind'> &
  Partial<Omit<VariableRow, 'id' | 'company_id' | 'created_at' | 'scope' | 'name' | 'code' | 'kind'>>

type OptionRow = {
  id: string
  company_id: string
  variable_id: string
  name: string
  sort: number
  is_active: boolean
  created_at: string
}
type ModelVariableRow = {
  id: string
  company_id: string
  model_id: string
  variable_id: string
  value: string | null
  min_value: number | null
  max_value: number | null
  created_at: string
}
type QuoteInputRow = {
  id: string
  company_id: string
  quote_id: string
  variable_id: string
  value: string
  created_at: string
}

/** One value to save: a value (fixed variables, components, quote inputs) or limits (model input variables). */
export type ValueArg = { variable_id: string; value?: string; min?: number; max?: number }

/** The frozen copy of a model kept on a quote. */
type SnapshotVariable = {
  variable_id: string
  code: string
  name: string
  kind: VariableKind
  unit: string | null
  source: VariableSource
  size_role: SizeRole | null
  required: boolean
  value: string | null
  min: number | null
  max: number | null
  /** the options of a choice made on the quote (not there in older copies) */
  options?: { id: string; name: string }[] | null
}
type SnapshotComponent = {
  id: string
  code: string | null
  notes: string | null
  /** not there in copies taken before quantities existed */
  quantity?: string | null
  /** counted only when this option was picked on the quote; empty: always (as in older copies) */
  only?: { variable_id: string; option_id: string } | null
  type: { id: string; name: string }
  item: { id: string; code: string; name: string } | null
  values: { variable_id: string; code: string; name: string; kind: VariableKind; unit: string | null; value: string }[]
}
export type ModelSnapshot = {
  captured_at: string
  model: {
    id: string
    name: string
    description: string | null
    system: { id: string; name: string; family: string }
    product_type: { id: string; name: string }
    opening_type: { id: string; name: string }
  }
  variables: SnapshotVariable[]
  components: SnapshotComponent[]
}

type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Insert>; Relationships: [] }
export type VariableTables = {
  variable_definitions: Table<VariableRow, VariableInsert>
  variable_options: Table<OptionRow, { variable_id: string; name: string; sort?: number; is_active?: boolean }>
  model_variables: Table<ModelVariableRow, { model_id: string; variable_id: string }>
  quote_input_values: Table<QuoteInputRow, { quote_id: string; variable_id: string; value: string }>
}
export type VariableFunctions = {
  price_items: {
    Args: { p_items: string[]; p_color: string | null }
    Returns: {
      material_id: string
      unit: string
      conversion_factor: number | null
      has_bar: boolean
      needs_color: boolean
      net_price: number | null
      problem: string | null
    }[]
  }
  quote_parts: {
    Args: { p_quote: string }
    Returns: {
      id: string
      code: string
      name: string
      unit: string | null
      color_name: string | null
      quantity: number
    }[]
  }
  fill_quote: {
    Args: {
      p_quote: string
      p_lines: { component_id: string; material_id: string; quantity: number; color_id: string | null }[]
    }
    Returns: undefined
  }
  save_model_variables: { Args: { p_model: string; p_values: ValueArg[] }; Returns: undefined }
  save_quote_inputs: { Args: { p_quote: string; p_values: ValueArg[] }; Returns: undefined }
  refresh_quote_model: { Args: { p_quote: string }; Returns: undefined }
}
