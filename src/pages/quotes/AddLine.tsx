import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { useAsync } from '../../lib/core/useAsync'
import { num } from '../../lib/core/format'
import { fetchMaterials, KIND_LABEL, UNIT_LABEL, type Kind } from '../../lib/materials/materials'
import { addLine, lineRow } from '../../lib/quotes/quotes'

const KINDS = Object.keys(KIND_LABEL) as Kind[]

/** Pick a material, type the quantity. The price comes from the price list by itself. */
export default function AddLine({ quoteId, onAdded }: { quoteId: string; onAdded: () => void }) {
  const materials = useAsync(fetchMaterials)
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
          {KINDS.map((k) => (
            <optgroup key={k} label={KIND_LABEL[k]}>
              {usable
                .filter((m) => m.kind === k)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} · {m.name} ({num(m.current_price!)} / {UNIT_LABEL[m.unit]})
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="field">
        <span>الكمية{picked ? ` (${UNIT_LABEL[picked.unit]})` : ''}</span>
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
