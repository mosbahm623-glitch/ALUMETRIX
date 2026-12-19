// The shape of the model tables and views (split from database.types.ts to keep each file short).
export type ModelRow = {
  id: string
  company_id: string
  system_id: string
  product_type_id: string
  opening_type_id: string
  name: string
  sash_count: number
  description: string | null
  min_width_cm: number | null
  max_width_cm: number | null
  min_height_cm: number | null
  max_height_cm: number | null
  features: { name: string; value: string }[]
  is_active: boolean
  created_at: string
}
export type ModelInsert = Pick<ModelRow, 'system_id' | 'product_type_id' | 'opening_type_id' | 'name'> &
  Partial<Omit<ModelRow, 'id' | 'company_id' | 'created_at'>>
export type ModelListRow = Pick<
  ModelRow,
  | 'id'
  | 'system_id'
  | 'product_type_id'
  | 'opening_type_id'
  | 'name'
  | 'sash_count'
  | 'description'
  | 'min_width_cm'
  | 'max_width_cm'
  | 'min_height_cm'
  | 'max_height_cm'
  | 'features'
  | 'is_active'
> & {
  system_name: string
  family_id: string
  family_name: string
  product_type_name: string
  opening_type_name: string
  quote_count: number
}
