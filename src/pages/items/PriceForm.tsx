import { useState, type FormEvent } from 'react'
import FormActions from '../../components/FormActions'
import { todayISO } from '../../lib/core/format'
import type { Item } from '../../lib/items/items'
import { addPrices, emptyPriceForm, priceRows, type CurrentPrice } from '../../lib/items/prices'
import PriceFields from './PriceFields'

type Props = { item: Item; current: CurrentPrice[]; onCancel: () => void; onAdded: () => void }

/** Add the next price of an item, or of as many of its colours as needed in one save. */
export default function PriceForm({ item, current, onCancel, onAdded }: Props) {
  const [form, setForm] = useState(() => emptyPriceForm(todayISO()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = priceRows(item.price_varies_by_color, form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await addPrices(item.id, built.rows)
    setBusy(false)
    if (err) return setError('ما اتحفظش، جرّب تاني')
    setError(null)
    setForm({ ...emptyPriceForm(todayISO()), supplierId: form.supplierId })
    onAdded()
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <h3>سعر جديد</h3>
      <PriceFields
        variesByColor={item.price_varies_by_color}
        unit={item.purchase_unit}
        form={form}
        onChange={setForm}
        current={current}
      />
      <FormActions busy={busy} error={error} onCancel={onCancel} />
    </form>
  )
}
