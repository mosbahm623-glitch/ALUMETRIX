import { supabase } from '../supabase'
import { numberOrNull, textOrNull } from '../core/format'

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
  status: Status
  issued_at: string | null
  created_at: string
  total: number
  list_total: number
  lines: number
  pricing: Pricing | null
}

const QUOTE_COLUMNS =
  'id,number,version,customer_id,customer_name,window_name,width_cm,height_cm,window_count,notes,status,issued_at,created_at,total,list_total,lines,pricing'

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

/** "عرض 12" or "عرض 12 (نسخة 2)". */
export const quoteTitle = (q: Pick<Quote, 'number' | 'version'>) =>
  q.version > 1 ? `عرض ${q.number} (نسخة ${q.version})` : `عرض ${q.number}`

export type QuoteForm = {
  customerId: string
  windowName: string
  width: string
  height: string
  count: string
  notes: string
}
type QuoteRow = {
  customer_id: string
  window_name: string
  width_cm: number | null
  height_cm: number | null
  window_count: number
  notes: string | null
}

/** The form as the database row, or an error message to show. Same rules the database checks. */
export function quoteRow(form: QuoteForm): { error: string } | { row: QuoteRow } {
  const windowName = form.windowName.trim()
  const width = numberOrNull(form.width)
  const height = numberOrNull(form.height)
  const count = form.count.trim() ? numberOrNull(form.count) : 1
  if (!form.customerId) return { error: 'اختار العميل' }
  if (!windowName) return { error: 'اكتب اسم الشباك' }
  if (form.width.trim() && (width === null || width <= 0)) return { error: 'العرض لازم يكون رقم' }
  if (form.height.trim() && (height === null || height <= 0)) return { error: 'الارتفاع لازم يكون رقم' }
  if (count === null || count <= 0 || !Number.isInteger(count)) return { error: 'العدد لازم يكون رقم صحيح' }
  return {
    row: {
      customer_id: form.customerId,
      window_name: windowName,
      width_cm: width,
      height_cm: height,
      window_count: count,
      notes: textOrNull(form.notes),
    },
  }
}

/** A new quote (the database gives it its number), or (with id) a change to a draft. */
export const saveQuote = (row: QuoteRow, id?: string) =>
  id
    ? supabase.from('quotes').update(row).eq('id', id).select('id').single()
    : supabase.from('quotes').insert(row).select('id').single()

/** Locks the quote for good. */
export const issueQuote = (id: string) => supabase.from('quotes').update({ status: 'issued' }).eq('id', id)

/** A new draft of an issued quote, same number, priced the way the person chose. The issued one never changes. */
export const newVersion = (id: string, pricing: Pricing) =>
  supabase.rpc('new_quote_version', { p_quote: id, p_pricing: pricing })

/** What to tell the person when a new version can't be made, from the database's reason. */
export function versionErrorText(message: string): string {
  if (message.includes('material is stopped'))
    return 'فيه خامة في العرض ده متوقفة. شغّلها تاني من صفحة الخامات، وبعدين اعمل النسخة الجديدة.'
  if (message.includes('material has no price'))
    return 'فيه خامة في العرض ده ملهاش سعر النهارده. سجّل سعرها من صفحة الخامات، وبعدين اعمل النسخة الجديدة.'
  return 'فيه نسخة مسودة من العرض ده بالفعل، أو حصلت مشكلة. افتح قايمة العروض.'
}

export type Line = {
  id: string
  material_id: string
  code: string
  name: string
  unit: 'piece' | 'm' | 'm2' | 'kg' | 'pack'
  quantity: number
  list_price: number
  price: number
  price_reason: string | null
  price_changed_at: string | null
  price_changed_by_name: string | null
  amount: number
}

/** The lines of a quote in the order they were added. */
export const fetchLines = (quoteId: string) =>
  supabase
    .from('quote_line_list')
    .select(
      'id,material_id,code,name,unit,quantity,list_price,price,price_reason,price_changed_at,price_changed_by_name,amount',
    )
    .eq('quote_id', quoteId)
    .order('created_at')
    .returns<Line[]>()

/** A quantity typed in the add-line form, or an error message. */
export function lineRow(
  quoteId: string,
  form: { materialId: string; quantity: string },
): { error: string } | { row: { quote_id: string; material_id: string; quantity: number } } {
  if (!form.materialId) return { error: 'اختار الخامة' }
  const quantity = numberOrNull(form.quantity)
  if (quantity === null || quantity <= 0) return { error: 'اكتب الكمية' }
  return { row: { quote_id: quoteId, material_id: form.materialId, quantity } }
}

/** The price comes from the price list by itself (the database sets it). */
export const addLine = (row: { quote_id: string; material_id: string; quantity: number }) =>
  supabase.from('quote_lines').insert(row)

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
