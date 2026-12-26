import { supabase } from '../supabase'
import { numberOrNull, textOrNull } from '../core/format'
import type { PriceDisplay } from '../database.types'

export type { PriceDisplay }
export const DISPLAY_LABEL: Record<PriceDisplay, string> = {
  net_plus_tax: 'السعر قبل الضريبة + الضريبة منفصلة + الإجمالي شامل',
  gross: 'كل الأسعار شاملة الضريبة',
  net_only: 'الأسعار قبل الضريبة بس',
}

/** The named supplier-selection rules a company can use, in the order it sets. New rules are added here. */
export const SUPPLIER_RULES = [
  { id: 'default', label: 'المورد الافتراضي للصنف' },
  { id: 'lowest', label: 'أقل سعر (قبل الضريبة)' },
] as const

export type Settings = {
  taxes_enabled: boolean
  price_display: PriceDisplay
  supplier_rules: string[]
  suggest_lowest: boolean
  allow_manual_supplier: boolean
  /** the colour whose price the item list shows; an item with no price for it shows its lowest */
  base_color_id: string | null
  /** added to the profiles when a quote is filled from its model */
  waste_percent: number
}

export const fetchSettings = () =>
  supabase
    .from('company_settings')
    .select(
      'taxes_enabled,price_display,supplier_rules,suggest_lowest,allow_manual_supplier,base_color_id,waste_percent',
    )
    .returns<Settings[]>()
    .maybeSingle()

/** Every company has exactly one settings row (made with the company), so this only ever changes it. */
export const saveSettings = (s: Omit<Settings, 'waste_percent'>) =>
  supabase.from('company_settings').update(s).not('company_id', 'is', null)

export const saveWaste = (percent: number) =>
  supabase.from('company_settings').update({ waste_percent: percent }).not('company_id', 'is', null)

/** The waste percent as typed: from 0 to 100, to two decimals (the database checks the same). */
export function wasteValue(text: string): { error: string } | { value: number } {
  const n = numberOrNull(text)
  if (n === null || n < 0 || n > 100) return { error: 'اكتب نسبة من 0 لحد 100' }
  return { value: Math.round(n * 100) / 100 }
}

/** The rules as the person arranged them: only known names, each once. */
export const cleanRules = (rules: string[]) =>
  rules.filter((r, i) => SUPPLIER_RULES.some((k) => k.id === r) && rules.indexOf(r) === i)

export type Tax = { id: string; name: string; rate: number; sort: number; is_active: boolean; auto_apply: boolean }
export type TaxForm = { name: string; rate: string; autoApply: boolean }

export const fetchTaxes = () =>
  supabase.from('taxes').select('id,name,rate,sort,is_active,auto_apply').order('sort').order('name').returns<Tax[]>()

export function taxRow(
  form: TaxForm,
): { error: string } | { row: { name: string; rate: number; auto_apply: boolean } } {
  const name = form.name.trim()
  const rate = numberOrNull(form.rate)
  if (!name) return { error: 'اكتب اسم الضريبة' }
  if (rate === null || rate < 0) return { error: 'اكتب النسبة (رقم من صفر لفوق)' }
  return { row: { name, rate, auto_apply: form.autoApply } }
}

/** A new tax, or (with id) a change: rate, stop/start, automatic or not. A used tax is stopped, never deleted. */
export const saveTax = (
  row: { name?: string; rate?: number; auto_apply?: boolean; is_active?: boolean },
  id?: string,
) =>
  id
    ? supabase.from('taxes').update(row).eq('id', id)
    : supabase.from('taxes').insert({ name: row.name!, rate: row.rate!, auto_apply: row.auto_apply })

/** What is printed at the top and the foot of every quote: the company's own details and standing terms. */
export type CompanyInfo = {
  company_phone: string | null
  company_address: string | null
  tax_number: string | null
  quote_terms: string | null
}
export type CompanyInfoForm = { phone: string; address: string; taxNumber: string; terms: string }

export const fetchCompanyInfo = () =>
  supabase
    .from('company_settings')
    .select('company_phone,company_address,tax_number,quote_terms')
    .returns<CompanyInfo[]>()
    .maybeSingle()

export const companyInfoForm = (c: CompanyInfo | null): CompanyInfoForm => ({
  phone: c?.company_phone ?? '',
  address: c?.company_address ?? '',
  taxNumber: c?.tax_number ?? '',
  terms: c?.quote_terms ?? '',
})

export const saveCompanyInfo = (f: CompanyInfoForm) =>
  supabase
    .from('company_settings')
    .update({
      company_phone: textOrNull(f.phone),
      company_address: textOrNull(f.address),
      tax_number: textOrNull(f.taxNumber),
      quote_terms: textOrNull(f.terms),
    })
    .not('company_id', 'is', null)

/** How many days a customer's quote link lives; empty means it does not end by itself. */
export const fetchShareDays = () =>
  supabase.from('company_settings').select('share_days').returns<{ share_days: number | null }[]>().maybeSingle()

export const saveShareDays = (days: number | null) =>
  supabase.from('company_settings').update({ share_days: days }).not('company_id', 'is', null)

/** The days as typed: empty = no end, otherwise a whole number from 1 to 3650 (the database checks the same). */
export function shareDaysValue(text: string): { error: string } | { value: number | null } {
  if (!text.trim()) return { value: null }
  const n = numberOrNull(text)
  if (n === null || !Number.isInteger(n) || n < 1 || n > 3650) return { error: 'اكتب عدد أيام صحيح من 1 لحد 3650' }
  return { value: n }
}
