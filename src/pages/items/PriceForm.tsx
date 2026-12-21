import { useState, type FormEvent } from 'react'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { todayISO } from '../../lib/core/format'
import { addPrice, priceRow, type Item, type PriceForm as Form } from '../../lib/items/items'
import { choices } from '../../lib/lists/lists'
import { useList } from '../../lib/lists/useList'
import { fetchTaxes } from '../../lib/settings/settings'

const blank = (): Form => ({
  price: '',
  validFrom: todayISO(),
  note: '',
  colorId: '',
  supplierId: '',
  includesTax: false,
  taxId: '',
})

/** Add the next price of an item: for a colour (if the item is priced by colour), a supplier (optional), with or without tax. */
export default function PriceForm({
  item,
  onCancel,
  onAdded,
}: {
  item: Item
  onCancel: () => void
  onAdded: () => void
}) {
  const colors = useList('colors')
  const suppliers = useList('suppliers')
  const taxes = useAsync(fetchTaxes)
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch })

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = priceRow(item, form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await addPrice(built.row)
    setBusy(false)
    if (err) return setError('ما اتحفظش، جرّب تاني')
    setError(null)
    setForm({ ...blank(), colorId: form.colorId, supplierId: form.supplierId })
    onAdded()
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      {item.price_varies_by_color && (
        <label className="field">
          <span>اللون</span>
          <select value={form.colorId} onChange={(e) => set({ colorId: e.target.value })}>
            <option value="">اختار اللون</option>
            {choices(colors.data).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>المورد</span>
        <select value={form.supplierId} onChange={(e) => set({ supplierId: e.target.value })}>
          <option value="">من غير مورد (سعر عام)</option>
          {choices(suppliers.data).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="field-row">
        <label className="field">
          <span>السعر الجديد (لكل {item.purchase_unit})</span>
          <input
            value={form.price}
            onChange={(e) => set({ price: e.target.value })}
            inputMode="decimal"
            dir="ltr"
            required
          />
        </label>
        <label className="field">
          <span>يبدأ من</span>
          <input type="date" value={form.validFrom} onChange={(e) => set({ validFrom: e.target.value })} required />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={form.includesTax} onChange={(e) => set({ includesTax: e.target.checked })} />
        <span>السعر ده شامل ضريبة</span>
      </label>
      {form.includesTax && (
        <label className="field">
          <span>الضريبة اللي جوه السعر</span>
          <select value={form.taxId} onChange={(e) => set({ taxId: e.target.value })}>
            <option value="">اختار</option>
            {(taxes.data ?? [])
              .filter((t) => t.is_active)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.rate}%)
                </option>
              ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>ملاحظة / سبب (لو تصحيح)</span>
        <input value={form.note} onChange={(e) => set({ note: e.target.value })} />
      </label>
      <FormActions busy={busy} error={error} onCancel={onCancel} />
    </form>
  )
}
