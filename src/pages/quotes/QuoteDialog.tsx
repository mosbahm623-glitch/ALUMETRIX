import { useState, type FormEvent } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { fetchCustomers } from '../../lib/customers/customers'
import { fetchModels, rangeText } from '../../lib/models/models'
import { quoteRow, saveQuote, type Quote } from '../../lib/quotes/quotes'

type Props = { quote: Quote | null; onClose: () => void; onSaved: (id: string) => void }

const text = (n: number | null) => (n === null ? '' : String(n))

/** The customer and the window as written on the quote. Nothing is calculated from the size. */
export default function QuoteDialog({ quote, onClose, onSaved }: Props) {
  const customers = useAsync(fetchCustomers)
  const models = useAsync(fetchModels)
  const [form, setForm] = useState({
    customerId: quote?.customer_id ?? '',
    windowName: quote?.window_name ?? '',
    width: text(quote?.width_cm ?? null),
    height: text(quote?.height_cm ?? null),
    count: String(quote?.window_count ?? 1),
    notes: quote?.notes ?? '',
    modelId: quote?.model_id ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  const model = (models.data ?? []).find((m) => m.id === form.modelId)
  const modelEntries = (models.data ?? []).map((m) => ({
    id: m.id,
    name: `${m.name} - ${m.system_name}`,
    sort: 0,
    is_active: m.is_active,
  }))
  /** Picking a model names the window after it, unless the person already wrote another name. */
  function pickModel(modelId: string) {
    const next = (models.data ?? []).find((m) => m.id === modelId)
    const nameIsOurs = !form.windowName.trim() || form.windowName === model?.name
    setForm({ ...form, modelId, windowName: next && nameIsOurs ? next.name : form.windowName })
  }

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
        <ChoiceSelect
          label="الموديل (اختياري)"
          value={form.modelId}
          entries={modelEntries}
          onChange={pickModel}
          empty="بدون موديل"
        />
        {model && (
          <p className="muted small">
            {[model.product_type_name, model.opening_type_name, `${model.sash_count} ضلفة`].join(' · ')}
            {(model.min_width_cm ?? model.max_width_cm) !== null &&
              ` · العرض ${rangeText(model.min_width_cm, model.max_width_cm)}`}
            {(model.min_height_cm ?? model.max_height_cm) !== null &&
              ` · الارتفاع ${rangeText(model.min_height_cm, model.max_height_cm)}`}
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
