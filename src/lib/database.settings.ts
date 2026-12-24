// The shape of the company settings row (split from database.types.ts).
import type { PriceDisplay } from './database.types'

export type SettingsRow = {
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
  share_days: number | null
  base_color_id: string | null
  waste_percent: number
}
export type SettingsInsert = { company_id: string } & Partial<
  Pick<
    SettingsRow,
    | 'taxes_enabled'
    | 'price_display'
    | 'supplier_rules'
    | 'suggest_lowest'
    | 'allow_manual_supplier'
    | 'company_phone'
    | 'company_address'
    | 'tax_number'
    | 'quote_terms'
    | 'share_days'
    | 'base_color_id'
    | 'waste_percent'
  >
>
