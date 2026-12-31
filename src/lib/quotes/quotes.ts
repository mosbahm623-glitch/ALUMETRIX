import { supabase } from '../supabase'
import { numberOrNull, textOrNull } from '../core/format'
import { isLeafCount, MAX_LEAVES } from './drawing'
import type { PriceDisplay } from '../database.types'
import type { IssuedDetails } from '../database.shares'
import type { ModelSnapshot } from '../database.variables'

export type Status = 'draft' | 'issued'
export const STATUS_LABEL: Record<Status, string> = { draft: 'مسودة', issued: 'معتمد' }

/** How a new version is priced, chosen before it is made: today's list (the default) or the old version's prices exactly. */
export type Pricing = 'kept' | 'current'
export const PRICING_LABEL: Record<Pricing, string> = {
  current: 'بأسعار النهارده',
  kept: 'بأسعار النسخة القديمة',
}

export type Quote = {
  id: string
  number: number
  version: number
  customer_id: string
  customer_name: string
  window_name: string
  width_cm: number | null
  height_cm: number | null
  window_count: number
  notes: string | null
  model_id: string | null
  model_name: string | null
  model_snapshot: ModelSnapshot | null
  sash_count: number | null
  /** the customer and the company as they were at issue (empty on a draft) */
  issued_details: IssuedDetails | null
  status: Status
  issued_at: string | null
  created_at: string
  total: number
  list_total: number
  lines: number
  pricing: Pricing | null
  net_total: number
  tax_total: number
  price_display: PriceDisplay
}

const QUOTE_COLUMNS =
  'id,number,version,customer_id,customer_name,window_name,width_cm,height_cm,window_count,notes,model_id,model_name,model_snapshot,sash_count,issued_details,status,issued_at,created_at,total,list_total,lines,pricing,net_total,tax_total,price_display'

/** Every quote, newest number first, each number's versions newest first. */
export const fetchQuotes = () =>
  supabase
    .from('quote_list')
    .select(QUOTE_COLUMNS)
    .order('number', { ascending: false })
    .order('version', { ascending: false })
    .returns<Quote[]>()

export const fetchQuote = (id: string) =>
  supabase.from('quote_list').select(QUOTE_COLUMNS).eq('id', id).returns<Quote[]>().maybeSingle()

export type TaxLine = { name: string; rate: number; base: number; amount: number }

/** The tax lines of a quote: an issued quote's own, a draft's as they would be today. */
export const fetchTaxLines = (quoteId: string) =>
  supabase.from('quote_tax_list').select('name,rate,base,amount').eq('quote_id', quoteId).returns<TaxLine[]>()

/** What the customer sees as the quote's total, by the display mode it was made with. */
export const quoteTotal = (q: Pick<Quote, 'net_total' | 'tax_total' | 'price_display'>) =>
  q.price_display === 'net_only' ? q.net_total : q.net_total + q.tax_total

/** One line's value in the quote's display mode: with tax added in "all prices include tax", otherwise before tax. */
export const lineValue = (q: Pick<Quote, 'price_display'>, l: Pick<Line, 'net_amount'>, taxes: TaxLine[]) =>
  q.price_display === 'gross' ? l.net_amount * (1 + taxes.reduce((sum, t) => sum + t.rate, 0) / 100) : l.net_amount

/**
 * The one row the customer sees for the quote's work: name, size, count, unit price and total. No material, cost or
 * margin is part of it. The total is the quote's own (in the display mode it was made with); the unit price is that
 * total shared over the count.
 */
export function printRow(
  q: Pick<
    Quote,
    'window_name' | 'width_cm' | 'height_cm' | 'window_count' | 'net_total' | 'tax_total' | 'price_display'
  >,
) {
  const total = q.price_display === 'gross' ? q.net_total + q.tax_total : q.net_total
  const size = q.width_cm !== null && q.height_cm !== null ? `${q.width_cm} × ${q.height_cm} سم` : ''
  return { name: q.window_name, size, count: q.window_count, unit: total / q.window_count, total }
}

/** "عرض 12" or "عرض 12 (نسخة 2)". */
export const quoteTitle = (q: Pick<Quote, 'number' | 'version'>) =>
  q.version > 1 ? `عرض ${q.number} (نسخة ${q.version})` : `عرض ${q.number}`

/**
 * The file name of the quote saved as PDF: the title with no brackets, which a file name should not carry, and which of
 * the factory's own copies it is.
 */
export const pdfFileName = (q: Pick<Quote, 'number' | 'version'>, copy?: string) =>
  `${quoteTitle(q).replace(/[()]/g, '')}${copy ? ` - ${copy}` : ''}.pdf`

/** What the printed sheet reads from a quote: the same whether the signed-in factory or the customer's link opens it. */
export type SheetQuote = Pick<
  Quote,
  | 'number'
  | 'version'
  | 'customer_name'
  | 'window_name'
  | 'width_cm'
  | 'height_cm'
  | 'window_count'
  | 'notes'
  | 'status'
  | 'issued_at'
  | 'created_at'
  | 'net_total'
  | 'tax_total'
  | 'price_display'
>

export type QuoteForm = {
  customerId: string
  windowName: string
  width: string
  height: string
  count: string
  sashes: string
  notes: string
  modelId: string
}
type QuoteRow = {
  customer_id: string
  window_name: string
  width_cm: number | null
  height_cm: number | null
  window_count: number
  sash_count: number | null
  notes: string | null
  model_id: string | null
}

/** The form as the database row, or an error message to show. Same rules the database checks. */
export function quoteRow(form: QuoteForm): { error: string } | { row: QuoteRow } {
  const windowName = form.windowName.trim()
  const width = numberOrNull(form.width)
  const height = numberOrNull(form.height)
  const count = form.count.trim() ? numberOrNull(form.count) : 1
  const sashes = numberOrNull(form.sashes)
  if (!form.customerId) return { error: 'اختار العميل' }
  if (!windowName) return { error: 'اكتب اسم الشباك' }
  if (form.width.trim() && (width === null || width <= 0)) return { error: 'العرض لازم يكون رقم' }
  if (form.height.trim() && (height === null || height <= 0)) return { error: 'الارتفاع لازم يكون رقم' }
  if (form.sashes.trim() && !isLeafCount(sashes))
    return { error: `عدد الضلف لازم يكون رقم صحيح من 1 لحد ${MAX_LEAVES}` }
  if (count === null || count <= 0 || !Number.isInteger(count)) return { error: 'العدد لازم يكون رقم صحيح' }
  return {
    row: {
      customer_id: form.customerId,
      window_name: windowName,
      width_cm: width,
      height_cm: height,
      window_count: count,
      sash_count: sashes,
      notes: textOrNull(form.notes),
      model_id: form.modelId || null,
    },
  }
}

/** A new quote (the database gives it its number), or (with id) a change to a draft. */
export const saveQuote = (row: QuoteRow, id?: string) =>
  id
    ? supabase.from('quotes').update(row).eq('id', id).select('id').single()
    : supabase.from('quotes').insert(row).select('id').single()

/** Deletes a draft with its lines. An issued quote is never deleted: the database finds no draft, which is an error here. */
export const deleteQuote = (id: string) => supabase.from('quotes').delete().eq('id', id).select('id').single()

/** What to tell the person when a quote can't be issued, from the database's reason. */
export function issueErrorText(message: string): string {
  if (message.includes('out of date')) return 'الكميات محسوبة لمقاس أو اختيار تاني. دوس «أعد الحساب من الموديل» الأول.'
  if (message.includes('required input')) return 'فيه قيمة مطلوبة ناقصة. كمّلها من «تعديل البيانات».'
  if (message.includes('required size')) return 'المقاس ناقص. اكتبه من «تعديل البيانات».'
  return 'ما اتعتمدش، جرّب تاني'
}

/** Locks the quote for good. */
export const issueQuote = (id: string) => supabase.from('quotes').update({ status: 'issued' }).eq('id', id)

/** A new draft of an issued quote, same number, priced the way the person chose. The issued one never changes. */
export const newVersion = (id: string, pricing: Pricing) =>
  supabase.rpc('new_quote_version', { p_quote: id, p_pricing: pricing })

/** What to tell the person when a new version can't be made, from the database's reason. */
export function versionErrorText(message: string): string {
  if (message.includes('material is stopped'))
    return 'فيه خامة في العرض ده متوقفة. شغّلها تاني من صفحة الأصناف، وبعدين اعمل النسخة الجديدة.'
  if (message.includes('no conversion factor'))
    return 'فيه صنف في العرض ده محتاج معامل تحويل. اكتبه من صفحة الأصناف، وبعدين اعمل النسخة الجديدة.'
  if (message.includes('has no price') || message.includes('choose a supplier') || message.includes('choose a colour'))
    return 'فيه صنف في العرض ده ملهاش سعر النهارده (للون أو للمورد). سجّل سعره من صفحة الأصناف، وبعدين اعمل النسخة الجديدة.'
  return 'فيه نسخة مسودة من العرض ده بالفعل، أو حصلت مشكلة. افتح قايمة العروض.'
}

/** A material of a quote with its quantity and no money: all that a person who doesn't see prices gets. */
export type Part = Pick<Line, 'id' | 'code' | 'name' | 'unit' | 'color_name' | 'quantity'>

export const fetchParts = (quoteId: string) => supabase.rpc('quote_parts', { p_quote: quoteId }).returns<Part[]>()

export type Line = {
  id: string
  material_id: string
  code: string
  name: string
  unit: string | null
  color_id: string | null
  color_name: string | null
  /** the model's component this line was filled from; empty for a line added by hand */
  component_id: string | null
  /** filled for another size, choice or copy of the model than the quote has now */
  out_of_date: boolean
  supplier_name: string | null
  supplier_method: 'manual' | 'default' | 'lowest' | 'general'
  price_includes_tax: boolean
  price_changed: boolean
  net_amount: number
  quantity: number
  list_price: number
  price: number
  price_reason: string | null
  price_changed_at: string | null
  price_changed_by_name: string | null
  amount: number
}

/** The lines of a quote in the order they were added (those added together, by their items' codes). */
export const fetchLines = (quoteId: string) =>
  supabase
    .from('quote_line_list')
    .select(
      'id,material_id,code,name,unit,color_name,supplier_name,supplier_method,price_includes_tax,price_changed,net_amount,quantity,list_price,price,price_reason,price_changed_at,price_changed_by_name,amount,color_id,component_id,out_of_date',
    )
    .eq('quote_id', quoteId)
    .order('created_at')
    .order('code')
    .returns<Line[]>()

/** A quantity typed in the add-line form, or an error message. */
export type NewLine = {
  quote_id: string
  material_id: string
  quantity: number
  color_id: string | null
  supplier_id: string | null
}
export function lineRow(
  quoteId: string,
  form: { materialId: string; quantity: string; colorId: string; supplierId: string },
): { error: string } | { row: NewLine } {
  if (!form.materialId) return { error: 'اختار الصنف' }
  const quantity = numberOrNull(form.quantity)
  if (quantity === null || quantity <= 0) return { error: 'اكتب الكمية' }
  return {
    row: {
      quote_id: quoteId,
      material_id: form.materialId,
      quantity,
      color_id: form.colorId || null,
      supplier_id: form.supplierId || null,
    },
  }
}

export const METHOD_LABEL: Record<Line['supplier_method'], string> = {
  manual: 'اختيار يدوي',
  default: 'المورد الافتراضي',
  lowest: 'أقل سعر',
  general: 'سعر عام',
}

/** What to tell the person when a line can't be added, from the database's reason. */
export function lineErrorText(message: string): string {
  if (message.includes('choose a colour')) return 'الصنف ده سعره بيختلف باللون: اختار اللون.'
  if (message.includes('colour has no price')) return 'اللون ده مالوش سعر للصنف ده. سجّل سعره من الأصناف والأسعار.'
  if (message.includes('choose a supplier')) return 'اختار المورد: مفيش قاعدة بتختاره لوحدها وملوش سعر عام.'
  if (message.includes('supplier has no price')) return 'المورد ده مالوش سعر للصنف واللون ده.'
  if (message.includes('not allowed')) return 'الشركة مانعة تغيير المورد بالإيد.'
  if (message.includes('no conversion factor')) return 'الصنف ده محتاج معامل تحويل. اكتبه من الأصناف والأسعار.'
  if (message.includes('material is stopped')) return 'الصنف ده متوقف.'
  if (message.includes('has no price')) return 'الصنف ده ملوش سعر. سجّل سعره من الأصناف والأسعار.'
  return 'ما اتضافتش، جرّب تاني'
}

/** The price comes from the price list by itself (the database sets it). */
export const addLine = (row: NewLine) => supabase.from('quote_lines').insert(row)

/** A change to a line: quantity and price. A price other than the list price needs a reason. */
export function lineChange(
  line: Pick<Line, 'list_price'>,
  form: { quantity: string; price: string; reason: string },
): { error: string } | { row: { quantity: number; price: number; price_reason: string | null } } {
  const quantity = numberOrNull(form.quantity)
  const price = numberOrNull(form.price)
  const reason = textOrNull(form.reason)
  if (quantity === null || quantity <= 0) return { error: 'اكتب الكمية' }
  if (price === null || price < 0) return { error: 'اكتب السعر' }
  if (price !== line.list_price && !reason) return { error: 'اكتب سبب تغيير السعر' }
  return { row: { quantity, price, price_reason: price === line.list_price ? null : reason } }
}

export const updateLine = (id: string, row: { quantity: number; price: number; price_reason: string | null }) =>
  supabase.from('quote_lines').update(row).eq('id', id)

export const deleteLine = (id: string) => supabase.from('quote_lines').delete().eq('id', id)
