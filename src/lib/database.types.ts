// The shape of the database tables the app uses (written to match supabase/migrations).
type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Insert>; Relationships: [] }

type CustomerRow = {
  id: string
  company_id: string
  name: string
  phone: string | null
  address: string | null
  notes: string | null
  created_by: string | null
  created_at: string
}
type MaterialRow = {
  id: string
  company_id: string
  kind: 'profile' | 'glass' | 'accessory'
  code: string
  name: string
  unit: 'kg' | 'bar' | 'm' | 'm2' | 'piece'
  bar_length_mm: number | null
  weight_kg_per_m: number | null
  is_active: boolean
  created_at: string
}
type PriceRow = {
  id: string
  company_id: string
  material_id: string
  price: number
  valid_from: string
  note: string | null
  created_by: string | null
  created_at: string
}

export type Database = {
  public: {
    Tables: {
      companies: Table<{ id: string; name: string; is_active: boolean; created_at: string }, { name: string }>
      profiles: Table<
        {
          id: string
          company_id: string
          full_name: string | null
          role: 'admin' | 'owner' | 'user'
          is_active: boolean
          must_change_password: boolean
          created_at: string
        },
        { id: string; company_id: string; full_name?: string | null; role?: 'admin' | 'owner' | 'user'; is_active?: boolean }
      >
      user_permissions: Table<
        { user_id: string; module: string; level: 'view' | 'edit' },
        { user_id: string; module: string; level: 'view' | 'edit' }
      >
      customers: Table<
        CustomerRow,
        Pick<CustomerRow, 'name'> & Partial<Pick<CustomerRow, 'phone' | 'address' | 'notes'>>
      >
      materials: Table<
        MaterialRow,
        Pick<MaterialRow, 'kind' | 'code' | 'name' | 'unit'> &
          Partial<Pick<MaterialRow, 'bar_length_mm' | 'weight_kg_per_m' | 'is_active'>>
      >
      material_prices: Table<
        PriceRow,
        Pick<PriceRow, 'material_id' | 'price'> & Partial<Pick<PriceRow, 'valid_from' | 'note'>>
      >
    }
    Views: {
      material_list: {
        Row: Pick<
          MaterialRow,
          'id' | 'kind' | 'code' | 'name' | 'unit' | 'bar_length_mm' | 'weight_kg_per_m' | 'is_active'
        > & { current_price: number | null; price_from: string | null }
        Relationships: []
      }
    }
    Functions: { password_changed: { Args: Record<string, never>; Returns: undefined } }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
