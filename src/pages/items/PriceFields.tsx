import { useAsync } from '../../lib/core/useAsync'
import { money } from '../../lib/core/format'
import { ONE_PRICE, type CurrentPrice, type PriceForm } from '../../lib/items/prices'
import { choices } from '../../lib/lists/lists'
import { useList } from '../../lib/lists/useList'
import { fetchTaxes } from '../../lib/settings/settings'

type Props = {
  variesByColor: boolean
  /** the name of the unit the price is for */
  unit: string
  form: PriceForm
  onChange: (form: PriceForm) => void
  /** the prices in force, shown in the empty boxes */
  current?: CurrentPrice[]
}

/** The boxes for new prices: one, or one for each colour, sharing a start day, a note, a supplier and a tax. */
export default function PriceFields({ variesByColor, unit, form, onChange, current = [] }: Props) {
  const colors = useList('colors')
  const suppliers = useList('suppliers')
  const taxes = useAsync(fetchTaxes)
  const set = (patch: Partial<PriceForm>) => onChange({ ...form, ...patch })
  const now = (colorId: string | null) => {
    const p = current.find((c) => c.color_id === colorId && (c.supplier_id ?? '') === form.supplierId)
    return p ? `دلوقتي ${money(p.price)}` : undefined
  }
  const priceBox = (key: string, colorId: string | null) => (
    <input
      value={form.prices[key] ?? ''}
      onChange={(e) => set({ prices: { ...form.prices, [key]: e.target.value } })}
      placeholder={now(colorId)}
      inputMode="decimal"
      dir="ltr"
    />
  )

  return (
    <>
      {variesByColor ? (
        <fieldset className="color-prices">
          <legend>
            السعر لكل {unit} (سيب اللون اللي {current.length > 0 ? 'سعره مش هيتغيّر' : 'مالوش سعر'} فاضي)
          </legend>
          {choices(colors.data).map((c) => (
            <label key={c.id}>
              <span>{c.name}</span>
              {priceBox(c.id, c.id)}
            </label>
          ))}
          {colors.data?.length === 0 && <p className="muted small">لسه مفيش ألوان. ضيفها من الإعدادات.</p>}
        </fieldset>
      ) : (
        <label className="field">
          <span>السعر لكل {unit}</span>
          {priceBox(ONE_PRICE, null)}
        </label>
      )}
      <div className="field-row">
        <label className="field">
          <span>يبدأ من</span>
          <input type="date" value={form.validFrom} onChange={(e) => set({ validFrom: e.target.value })} required />
        </label>
        <label className="field">
          <span>ملاحظة على السعر (اختياري)</span>
          <input value={form.note} onChange={(e) => set({ note: e.target.value })} />
        </label>
      </div>
      <details>
        <summary>السعر من مورد معيّن أو شامل ضريبة</summary>
        <div className="form">
          <label className="field">
            <span>مورد السعر</span>
            <select value={form.supplierId} onChange={(e) => set({ supplierId: e.target.value })}>
              <option value="">من غير مورد (سعر عام)</option>
              {choices(suppliers.data).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={form.includesTax}
              onChange={(e) => set({ includesTax: e.target.checked })}
            />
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
        </div>
      </details>
    </>
  )
}
