// The shape of the model-component tables and view (split from database.types.ts to keep each file short).
export type PropertyKind = 'text' | 'number'
export type ComponentPropertyRow = {
  id: string
  company_id: string
  component_type_id: string
  name: string
  kind: PropertyKind
  sort: number
  is_active: boolean
  created_at: string
}
export type ComponentPropertyInsert = Pick<ComponentPropertyRow, 'component_type_id' | 'name'> &
  Partial<Pick<ComponentPropertyRow, 'kind' | 'sort' | 'is_active'>>
type ModelComponentRow = {
  id: string
  company_id: string
  model_id: string
  component_type_id: string
  material_id: string | null
  notes: string | null
  created_at: string
}
export type ComponentValue = { property_id: string; value: string }
export type ModelComponentListRow = Pick<
  ModelComponentRow,
  'id' | 'model_id' | 'component_type_id' | 'material_id' | 'notes'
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
}

type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Insert>; Relationships: [] }
type ListRow = { id: string; company_id: string; name: string; sort: number; is_active: boolean; created_at: string }
export type ComponentTables = {
  component_types: Table<ListRow, { name: string; sort?: number; is_active?: boolean }>
  component_properties: Table<ComponentPropertyRow, ComponentPropertyInsert>
  model_components: Table<ModelComponentRow, Pick<ModelComponentRow, 'model_id' | 'component_type_id'>>
  model_component_values: Table<
    { id: string; company_id: string; component_id: string; property_id: string; value: string; created_at: string },
    { component_id: string; property_id: string } & ComponentValue
  >
}
