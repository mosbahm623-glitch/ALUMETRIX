import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { fetchCustomers } from '../../lib/customers/customers'
import { quoteRow, saveQuote, type Quote } from '../../lib/quotes/quotes'

type Props = { quote: Quote | null; onClose: () => void; onSaved: (id: string) => void }

const text = (n: number | null) => (n === null ? '' : String(n))

/** The customer and the window as written on the quote. Nothing is calculated from the size. */
export default function QuoteDialog({ quote, onClose, onSaved }: Props) {
  const customers = useAsync(fetchCustomers)
  const [form, setForm] = useState({
    customerId: quote?.customer_id ?? '',
    windowName: quote?.window_name ?? '',
    width: text(quote?.width_cm ?? null),
    height: text(quote?.height_cm ?? null),
    count: String(quote?.window_count ?? 1),
    notes: quote?.notes ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = quoteRow(form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { data, error: err } = await saveQuote(built.row, quote?.id)
    setBusy(false)
    if (err || !data) return setError('ما اتحفظش، جرّب تاني')
    onSaved(data.id)
  }

  return (
    <Dialog title={quote ? 'تعديل بيانات العرض' : 'عرض سعر جديد'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>العميل</span>
          <select value={form.customerId} onChange={set('customerId')} required autoFocus>
            <option value="">اختار العميل</option>
            {(customers.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {customers.data?.length === 0 && (
          <p className="muted small">
            لسه مفيش عملاء. ضيف العميل الأول من <a href="#/customers">صفحة العملاء</a>.
          </p>
        )}
        <label className="field">
          <span>اسم الشباك</span>
          <input value={form.windowName} onChange={set('windowName')} placeholder="مثلاً: شباك جرار ضلفتين" required />
        </label>
        <div className="field-row">
          <label className="field">
            <span>العرض (سم)</span>
            <input value={form.width} onChange={set('width')} inputMode="decimal" dir="ltr" />
          </label>
          <label className="field">
            <span>الارتفاع (سم)</span>
            <input value={form.height} onChange={set('height')} inputMode="decimal" dir="ltr" />
          </label>
          <label className="field">
            <span>العدد</span>
            <input value={form.count} onChange={set('count')} inputMode="numeric" dir="ltr" />
          </label>
        </div>
        <label className="field">
          <span>ملاحظات</span>
          <textarea value={form.notes} onChange={set('notes')} rows={2} />
        </label>
        <FormActions busy={busy} error={error} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
