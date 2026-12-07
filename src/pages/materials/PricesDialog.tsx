import { useCallback, useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, num, todayISO } from '../../lib/core/format'
import { addPrice, fetchPrices, priceRow, UNIT_LABEL, type Material } from '../../lib/materials/materials'

type Props = { material: Material; canEdit: boolean; onClose: () => void; onAdded: () => void }

/** The price history of one material (newest first) and, for editors, a form to add the next price. */
export default function PricesDialog({ material, canEdit, onClose, onAdded }: Props) {
  const load = useCallback(() => fetchPrices(material.id), [material.id])
  const { data, loading, failed, reload } = useAsync(load)
  const [form, setForm] = useState({ price: '', validFrom: todayISO(), note: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const unit = UNIT_LABEL[material.unit]

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = priceRow(material.id, form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await addPrice(built.row)
    setBusy(false)
    if (err) return setError('ما اتحفظش، جرّب تاني')
    setError(null)
    setForm({ price: '', validFrom: todayISO(), note: '' })
    reload()
    onAdded()
  }

  return (
    <Dialog title="الأسعار" subtitle={`${material.code} · ${material.name}`} onClose={onClose}>
      {canEdit && (
        <form className="form" onSubmit={onSubmit}>
          <div className="field-row">
            <label className="field">
              <span>السعر الجديد (لكل {unit})</span>
              <input
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                inputMode="decimal"
                dir="ltr"
                required
              />
            </label>
            <label className="field">
              <span>يبدأ من</span>
              <input
                type="date"
                value={form.validFrom}
                onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                required
              />
            </label>
          </div>
          <label className="field">
            <span>ملاحظة</span>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          <FormActions busy={busy} error={error} onCancel={onClose} />
        </form>
      )}
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <p className="msg msg-error">ما قدرناش نجيب الأسعار، جرّب تاني</p>
      ) : (data ?? []).length === 0 ? (
        <p className="empty">لسه مفيش أسعار للخامة دي</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>من تاريخ</th>
              <th>السعر (لكل {unit})</th>
              <th>ملاحظة</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((p) => (
              <tr key={p.id}>
                <td>{dateText(p.valid_from)}</td>
                <td>{num(p.price)}</td>
                <td>{p.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Dialog>
  )
}
