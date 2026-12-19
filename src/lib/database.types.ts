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
  unit: 'piece' | 'm' | 'm2' | 'kg' | 'pack'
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
type QuoteRow = {
  id: string
  company_id: string
  number: number
  version: number
  customer_id: string
  window_name: string
  width_cm: number | null
  height_cm: number | null
  window_count: number
  notes: string | null
  status: 'draft' | 'issued'
  issued_at: string | null
  issued_by: string | null
  created_by: string | null
  created_at: string
  pricing: 'kept' | 'current' | null
}
type QuoteLineRow = {
  id: string
  company_id: string
  quote_id: string
  material_id: string
  quantity: number
  list_price: number
  price: number
  price_reason: string | null
  price_changed_by: string | null
  price_changed_at: string | null
  source_line_id: string | null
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
      quotes: Table<
        QuoteRow,
        Pick<QuoteRow, 'customer_id' | 'window_name'> &
          Partial<Pick<QuoteRow, 'width_cm' | 'height_cm' | 'window_count' | 'notes' | 'status'>>
      >
      quote_lines: Table<
        QuoteLineRow,
        Pick<QuoteLineRow, 'quote_id' | 'material_id' | 'quantity'> &
          Partial<Pick<QuoteLineRow, 'price' | 'price_reason'>>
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
      quote_list: {
        Row: Pick<
          QuoteRow,
          | 'id'
          | 'number'
          | 'version'
          | 'customer_id'
          | 'window_name'
          | 'width_cm'
          | 'height_cm'
          | 'window_count'
          | 'notes'
          | 'status'
          | 'issued_at'
          | 'created_at'
          | 'pricing'
        > & { customer_name: string; total: number; list_total: number; lines: number }
        Relationships: []
      }
      quote_line_list: {
        Row: Pick<
          QuoteLineRow,
          | 'id'
          | 'quote_id'
          | 'material_id'
          | 'quantity'
          | 'list_price'
          | 'price'
          | 'price_reason'
          | 'price_changed_at'
          | 'created_at'
        > &
          Pick<MaterialRow, 'code' | 'name' | 'unit'> & { price_changed_by_name: string | null; amount: number }
        Relationships: []
      }
    }
    Functions: {
      new_quote_version: { Args: { p_quote: string; p_pricing: 'kept' | 'current' }; Returns: string }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
