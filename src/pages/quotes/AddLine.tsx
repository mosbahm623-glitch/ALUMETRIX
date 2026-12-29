import { useCallback, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { useAsync } from '../../lib/core/useAsync'
import { money } from '../../lib/core/format'
import { fetchItems } from '../../lib/items/items'
import { fetchCurrentPrices } from '../../lib/items/prices'
import { choices } from '../../lib/lists/lists'
import { useList } from '../../lib/lists/useList'
import { fetchSettings } from '../../lib/settings/settings'
import { addLine, lineErrorText, lineRow } from '../../lib/quotes/quotes'

const blank = { materialId: '', quantity: '', colorId: '', supplierId: '' }

/** Pick an item (and its colour or supplier when it needs one), type the quantity. The price comes from the price list. */
export default function AddLine({ quoteId, onAdded }: { quoteId: string; onAdded: () => void }) {
  const items = useAsync(fetchItems)
  const colors = useList('colors')
  const settings = useAsync(fetchSettings)
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // an item with no price at all, or with no conversion factor yet, can't be on a quote
  const usable = (items.data ?? []).filter(
    (m) => m.is_active && m.current_price !== null && m.conversion_factor !== null,
  )
  const picked = usable.find((m) => m.id === form.materialId)
  const loadPrices = useCallback(
    () => (form.materialId ? fetchCurrentPrices(form.materialId) : Promise.resolve({ data: [], error: null })),
    [form.materialId],
  )
  const prices = useAsync(loadPrices)
  const bySupplier = (prices.data ?? []).filter(
    (p) =>
      p.supplier_id && p.supplier_active && (p.color_id ?? '') === (picked?.price_varies_by_color ? form.colorId : ''),
  )
  const cheapest = [...bySupplier].sort((a, b) => a.net_price - b.net_price)[0]
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = lineRow(quoteId, form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await addLine(built.row)
    setBusy(false)
    if (err) return setError(lineErrorText(err.message))
    setError(null)
    setForm(blank)
    onAdded()
  }

  return (
    <form className="add-line" onSubmit={onSubmit}>
      <label className="field">
        <span>الصنف</span>
        <select value={form.materialId} onChange={(e) => setForm({ ...blank, materialId: e.target.value })}>
          <option value="">اختار الصنف</option>
          {[...new Set(usable.map((m) => m.category_name))].map((k) => (
            <optgroup key={k} label={k}>
              {usable
                .filter((m) => m.category_name === k)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} · {m.name}
                    {m.current_price !== null && ` (${money(m.current_price)} / ${m.purchase_unit})`}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      {picked?.price_varies_by_color && (
        <label className="field">
          <span>اللون</span>
          <select value={form.colorId} onChange={(e) => set({ colorId: e.target.value, supplierId: '' })}>
            <option value="">اختار اللون</option>
            {choices(colors.data).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {picked && settings.data?.allow_manual_supplier && bySupplier.length > 0 && (
        <label className="field">
          <span>المورد</span>
          <select value={form.supplierId} onChange={(e) => set({ supplierId: e.target.value })}>
            <option value="">حسب قواعد الشركة</option>
            {bySupplier.map((p) => (
              <option key={p.price_id} value={p.supplier_id!}>
                {p.supplier_name} ({money(p.net_price)})
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>الكمية{picked ? ` (${picked.purchase_unit})` : ''}</span>
        <input
          value={form.quantity}
          onChange={(e) => set({ quantity: e.target.value })}
          inputMode="decimal"
          dir="ltr"
        />
      </label>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        <Plus size={18} aria-hidden="true" /> إضافة
      </button>
      {settings.data?.suggest_lowest &&
        cheapest &&
        bySupplier.length > 1 &&
        form.supplierId !== cheapest.supplier_id && (
          <p className="muted small">
            أرخص مورد: {cheapest.supplier_name} ({money(cheapest.net_price)} قبل الضريبة)
          </p>
        )}
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
