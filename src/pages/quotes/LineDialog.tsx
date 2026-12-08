import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { num } from '../../lib/core/format'
import { UNIT_LABEL } from '../../lib/materials/materials'
import { deleteLine, lineChange, updateLine, type Line } from '../../lib/quotes/quotes'

type Props = { line: Line; onClose: () => void; onSaved: () => void }

/** Change the quantity or the price of one line. A price other than the list price needs a reason. */
export default function LineDialog({ line, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    quantity: String(line.quantity),
    price: String(line.price),
    reason: line.price_reason ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })
  const priceChanged = Number(form.price) !== line.list_price

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = lineChange(line, form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await updateLine(line.id, built.row)
    setBusy(false)
    if (err) return setError('ما اتحفظش، جرّب تاني')
    onSaved()
  }

  async function onDelete() {
    setBusy(true)
    const { error: err } = await deleteLine(line.id)
    setBusy(false)
    if (err) return setError('ما اتشالتش، جرّب تاني')
    onSaved()
  }

  return (
    <Dialog title="تعديل سطر" subtitle={`${line.code} · ${line.name}`} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <div className="field-row">
          <label className="field">
            <span>الكمية ({UNIT_LABEL[line.unit]})</span>
            <input value={form.quantity} onChange={set('quantity')} inputMode="decimal" dir="ltr" required />
          </label>
          <label className="field">
            <span>السعر</span>
            <input value={form.price} onChange={set('price')} inputMode="decimal" dir="ltr" required />
          </label>
        </div>
        <p className="muted small">سعر القايمة: {num(line.list_price)}. ده بيفضل محفوظ جنب أي سعر تكتبه.</p>
        {priceChanged && (
          <label className="field">
            <span>سبب تغيير السعر</span>
            <input value={form.reason} onChange={set('reason')} required />
          </label>
        )}
        <FormActions busy={busy} error={error} onCancel={onClose} />
        <button type="button" className="btn btn-ghost btn-danger" onClick={() => void onDelete()} disabled={busy}>
          شيل السطر ده من العرض
        </button>
      </form>
    </Dialog>
  )
}
