import { useCallback, useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, num, todayISO } from '../../lib/core/format'
import { addPrice, fetchPrices, priceRow, type Item } from '../../lib/items/items'
import { changeLines, fetchChanges } from '../../lib/items/changes'

type Props = { item: Item; canPrice: boolean; onClose: () => void; onAdded: () => void }

/** One item: its price history (staff add the next price) and everything that was ever changed on it. */
export default function ItemCard({ item, canPrice, onClose, onAdded }: Props) {
  const prices = useAsync(useCallback(() => fetchPrices(item.id), [item.id]))
  const changes = useAsync(useCallback(() => fetchChanges(item.id), [item.id]))
  const [form, setForm] = useState({ price: '', validFrom: todayISO(), note: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = priceRow(item.id, form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await addPrice(built.row)
    setBusy(false)
    if (err) return setError('ما اتحفظش، جرّب تاني')
    setError(null)
    setForm({ price: '', validFrom: todayISO(), note: '' })
    prices.reload()
    onAdded()
  }

  const logged = (changes.data ?? []).filter((c) => c.action === 'insert' || changeLines(c).length > 0)
  return (
    <Dialog title="بطاقة الصنف" subtitle={`${item.code} · ${item.name}`} onClose={onClose}>
      <p className="muted small">
        {item.category_name} · الشراء بـ{item.purchase_unit}، والاستخدام بـ{item.usage_unit}
        {item.conversion_factor !== 1 && ` (الواحدة = ${num(item.conversion_factor)})`}
      </p>
      {canPrice && (
        <form className="form" onSubmit={onSubmit}>
          <div className="field-row">
            <label className="field">
              <span>السعر الجديد (لكل {item.purchase_unit})</span>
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
      <h3>الأسعار</h3>
      {prices.loading ? (
        <p className="muted">بيحمّل...</p>
      ) : (prices.data ?? []).length === 0 ? (
        <p className="empty">لسه مفيش أسعار للصنف ده</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>من تاريخ</th>
              <th>السعر (لكل {item.purchase_unit})</th>
              <th>ملاحظة</th>
            </tr>
          </thead>
          <tbody>
            {(prices.data ?? []).map((p) => (
              <tr key={p.id}>
                <td>{dateText(p.valid_from)}</td>
                <td>{num(p.price)}</td>
                <td>{p.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h3>سجل التعديلات</h3>
      {logged.length === 0 ? (
        <p className="empty">مفيش تعديلات</p>
      ) : (
        <ul className="plain-list small">
          {logged.map((c) => (
            <li key={c.id}>
              <span className="muted">
                {dateText(c.changed_at.slice(0, 10))} · {c.changed_by_name ?? '—'}
              </span>{' '}
              {c.action === 'insert' ? 'اتضاف الصنف' : changeLines(c).join(' | ')}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
