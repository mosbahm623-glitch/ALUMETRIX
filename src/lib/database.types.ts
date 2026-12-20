// The shape of the database tables the app uses (written to match supabase/migrations).
export type PriceDisplay = 'net_plus_tax' | 'gross' | 'net_only'
import type { ModelInsert, ModelListRow, ModelRow } from './database.models'
import type { ComponentTables, ModelComponentListRow, SaveComponentArgs } from './database.components'
import type { ModelSnapshot, VariableFunctions, VariableTables } from './database.variables'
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
type ListRow = { id: string; company_id: string; name: string; sort: number; is_active: boolean; created_at: string }
type ListInsert = { name: string; sort?: number; is_active?: boolean }
type MaterialRow = {
  id: string
  company_id: string
  code: string
  name: string
  category_id: string
  purchase_unit_id: string
  usage_unit_id: string
  conversion_factor: number
  price_varies_by_color: boolean
  default_supplier_id: string | null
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
  color_id: string | null
  supplier_id: string | null
  includes_tax: boolean
  tax_id: string | null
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
  price_display: PriceDisplay | null
  model_id: string | null
  model_snapshot: ModelSnapshot | null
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
  color_id: string | null
  supplier_id: string | null
  created_at: string
}

export type Database = {
  public: {
    Tables: ComponentTables &
      VariableTables & {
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
        Pick<MaterialRow, 'code' | 'name' | 'category_id' | 'purchase_unit_id' | 'usage_unit_id'> &
          Partial<
            Pick<
              MaterialRow,
              | 'conversion_factor'
              | 'bar_length_mm'
              | 'weight_kg_per_m'
              | 'is_active'
              | 'price_varies_by_color'
              | 'default_supplier_id'
            >
          >
      >
      material_prices: Table<
        PriceRow,
        Pick<PriceRow, 'material_id' | 'price'> &
          Partial<Pick<PriceRow, 'valid_from' | 'note' | 'color_id' | 'supplier_id' | 'includes_tax' | 'tax_id'>>
      >
      material_families: Table<ListRow, ListInsert>
      colors: Table<ListRow, ListInsert>
      suppliers: Table<ListRow & { phone: string | null; notes: string | null }, ListInsert>
      taxes: Table<
        ListRow & { rate: number; auto_apply: boolean },
        ListInsert & { rate: number; auto_apply?: boolean }
      >
      company_settings: Table<
        {
          company_id: string
          id: string
          taxes_enabled: boolean
          price_display: PriceDisplay
          supplier_rules: string[]
          suggest_lowest: boolean
          allow_manual_supplier: boolean
          company_phone: string | null
          company_address: string | null
          tax_number: string | null
          quote_terms: string | null
        },
        {
          company_id: string
          taxes_enabled?: boolean
          price_display?: PriceDisplay
          supplier_rules?: string[]
          suggest_lowest?: boolean
          allow_manual_supplier?: boolean
          company_phone?: string | null
          company_address?: string | null
          tax_number?: string | null
          quote_terms?: string | null
        }
      >
      item_categories: Table<ListRow, ListInsert>
      product_types: Table<ListRow, ListInsert>
      opening_types: Table<ListRow, ListInsert>
            window_models: Table<ModelRow, ModelInsert>
      units: Table<ListRow, ListInsert>
      profile_systems: Table<
        {
          id: string
          company_id: string
          family_id: string
          name: string
          maker: string | null
          notes: string | null
          is_active: boolean
          created_at: string
        },
        { family_id: string; name: string; maker?: string | null; notes?: string | null; is_active?: boolean }
      >
      system_items: Table<
        { id: string; company_id: string; system_id: string; material_id: string; note: string | null; created_at: string },
        { system_id: string; material_id: string; note?: string | null }
      >
      quotes: Table<
        QuoteRow,
        Pick<QuoteRow, 'customer_id' | 'window_name'> &
          Partial<Pick<QuoteRow, 'width_cm' | 'height_cm' | 'window_count' | 'notes' | 'status' | 'model_id'>>
      >
      quote_lines: Table<
        QuoteLineRow,
        Pick<QuoteLineRow, 'quote_id' | 'material_id' | 'quantity'> &
          Partial<Pick<QuoteLineRow, 'price' | 'price_reason' | 'color_id' | 'supplier_id'>>
      >
    }
    Views: {
      material_list: {
        Row: Pick<
          MaterialRow,
          | 'id'
          | 'code'
          | 'name'
          | 'category_id'
          | 'purchase_unit_id'
          | 'usage_unit_id'
          | 'conversion_factor'
          | 'bar_length_mm'
          | 'weight_kg_per_m'
          | 'is_active'
          | 'price_varies_by_color'
          | 'default_supplier_id'
        > & {
          missing_colors: number
          category_name: string
          category_sort: number
          purchase_unit: string
          usage_unit: string
          current_price: number | null
          price_from: string | null
          system_count: number
        }
        Relationships: []
      }
      model_list: { Row: ModelListRow; Relationships: [] }
      model_component_list: { Row: ModelComponentListRow; Relationships: [] }
      system_list: {
        Row: {
          id: string
          family_id: string
          family_name: string
          name: string
          maker: string | null
          notes: string | null
          is_active: boolean
          item_count: number
        }
        Relationships: []
      }
      system_item_list: {
        Row: Record<string, unknown>
        Relationships: []
      }
      current_prices: {
        Row: {
          price_id: string
          material_id: string
          color_id: string | null
          color_name: string | null
          supplier_id: string | null
          supplier_name: string | null
          supplier_active: boolean | null
          price: number
          includes_tax: boolean
          tax_name: string | null
          tax_rate: number
          net_price: number
          valid_from: string
          note: string | null
        }
        Relationships: []
      }
      quote_tax_list: {
        Row: { quote_id: string; name: string; rate: number; base: number; amount: number }
        Relationships: []
      }
      change_log_list: {
        Row: {
          id: number
          table_name: string
          row_id: string
          action: 'insert' | 'update' | 'delete'
          changes: Record<string, [unknown, unknown]>
          changed_at: string
          changed_by_name: string | null
        }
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
          | 'model_id'
          | 'model_snapshot'
        > & {
          price_display: PriceDisplay
          model_name: string | null
          customer_name: string
          total: number
          list_total: number
          lines: number
          net_total: number
          tax_total: number
        }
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
          Pick<MaterialRow, 'code' | 'name'> & {
            unit: string | null
            price_changed_by_name: string | null
            amount: number
            net_amount: number
            color_name: string | null
            supplier_name: string | null
            supplier_method: 'manual' | 'default' | 'lowest' | 'general'
            price_includes_tax: boolean
            price_changed: boolean
          }
        Relationships: []
      }
    }
    Functions: {
      copy_system_items: { Args: { p_target: string; p_source: string }; Returns: number }
      save_model_component: { Args: SaveComponentArgs; Returns: string }
    } & VariableFunctions & {
      new_quote_version: { Args: { p_quote: string; p_pricing: 'kept' | 'current' }; Returns: string }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
