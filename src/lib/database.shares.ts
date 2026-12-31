// The shape of the customer-link table and calls (split from database.types.ts).
import type { PriceDisplay } from './database.types'

export type ShareRow = {
  id: string
  company_id: string
  quote_id: string
  token: string
  expires_at: string | null
  revoked_at: string | null
  created_by: string | null
  created_at: string
}

/** What the drawing needs besides the size: product type and opening method (null with no model) and number of leaves. */
export type QuoteShape = { product: string | null; opening: string | null; sashes: string | null }

/** The company's and the customer's details, kept on a quote when it is issued: later changes to them don't reach it. */
export type IssuedDetails = {
  company: string | null
  info: {
    company_phone: string | null
    company_address: string | null
    tax_number: string | null
    quote_terms: string | null
  } | null
  customer: { name: string; phone: string | null; address: string | null } | null
}
/** What the public gets for one link: the figures the printed sheet shows, nothing from inside the factory. */
type SharedQuoteData = IssuedDetails & {
  status: 'ok'
  quote: {
    number: number
    version: number
    customer_name: string
    window_name: string
    width_cm: number | null
    height_cm: number | null
    window_count: number
    notes: string | null
    status: 'draft' | 'issued'
    issued_at: string | null
    created_at: string
    net_total: number
    tax_total: number
    price_display: PriceDisplay
  }
  taxes: { name: string; rate: number; base: number; amount: number }[]
  shape: QuoteShape
}
type SharedQuoteResult = SharedQuoteData | { status: 'missing' | 'expired' }

export type ShareFunctions = {
  create_quote_share: { Args: { p_quote: string }; Returns: string }
  revoke_quote_share: { Args: { p_quote: string }; Returns: undefined }
  shared_quote: { Args: { p_token: string }; Returns: SharedQuoteResult }
}
