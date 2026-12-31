// The shape of the model-component tables and view (split from database.types.ts to keep each file short).
type ModelComponentRow = {
  id: string
  company_id: string
  model_id: string
  component_type_id: string
  material_id: string | null
  code: string | null
  notes: string | null
  /** for one window, as typed: a number or a formula */
  quantity: string | null
  /** counted only when this option is picked on the quote */
  only_option_id: string | null
  created_at: string
}
type ComponentValue = { variable_id: string; value: string }
export type ModelComponentListRow = Pick<
  ModelComponentRow,
  'id' | 'model_id' | 'component_type_id' | 'material_id' | 'code' | 'notes' | 'quantity' | 'only_option_id'
> & {
  component_type_name: string
  material_code: string | null
  material_name: string | null
  values: ComponentValue[]
}
export type SaveComponentArgs = {
  p_id: string | null
  p_model: string
  p_type: string
  p_material: string | null
  p_notes: string | null
  p_values: ComponentValue[]
  p_code: string | null
  p_quantity: string | null
  p_only_option: string | null
}

type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Insert>; Relationships: [] }
type ListRow = { id: string; company_id: string; name: string; sort: number; is_active: boolean; created_at: string }
export type ComponentTables = {
  component_types: Table<ListRow, { name: string; sort?: number; is_active?: boolean }>
  model_components: Table<ModelComponentRow, Pick<ModelComponentRow, 'model_id' | 'component_type_id'>>
}
