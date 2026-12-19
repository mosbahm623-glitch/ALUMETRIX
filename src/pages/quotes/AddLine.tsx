import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { useAsync } from '../../lib/core/useAsync'
import { num } from '../../lib/core/format'
import { fetchItems } from '../../lib/items/items'
import { addLine, lineRow } from '../../lib/quotes/quotes'

/** Pick a material, type the quantity. The price comes from the price list by itself. */
export default function AddLine({ quoteId, onAdded }: { quoteId: string; onAdded: () => void }) {
  const materials = useAsync(fetchItems)
  const [form, setForm] = useState({ materialId: '', quantity: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const usable = (materials.data ?? []).filter((m) => m.is_active && m.current_price !== null)
  const picked = usable.find((m) => m.id === form.materialId)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = lineRow(quoteId, form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await addLine(built.row)
    setBusy(false)
    if (err) return setError('ما اتضافتش، جرّب تاني')
    setError(null)
    setForm({ materialId: '', quantity: '' })
    onAdded()
  }

  return (
    <form className="add-line" onSubmit={onSubmit}>
      <label className="field">
        <span>الخامة</span>
        <select value={form.materialId} onChange={(e) => setForm({ ...form, materialId: e.target.value })}>
          <option value="">اختار الخامة</option>
          {[...new Set(usable.map((m) => m.category_name))].map((k) => (
            <optgroup key={k} label={k}>
              {usable
                .filter((m) => m.category_name === k)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} · {m.name} ({num(m.current_price!)} / {m.purchase_unit})
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="field">
        <span>الكمية{picked ? ` (${picked.purchase_unit})` : ''}</span>
        <input
          value={form.quantity}
          onChange={(e) => setForm({ ...form, quantity: e.target.value })}
          inputMode="decimal"
          dir="ltr"
        />
      </label>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        <Plus size={18} aria-hidden="true" /> إضافة
      </button>
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
