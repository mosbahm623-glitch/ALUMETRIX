import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { choices } from '../../lib/lists/lists'
import { useList } from '../../lib/lists/useList'
import { todayISO } from '../../lib/core/format'
import { addPrice, emptyItemForm, firstPrice, itemErrorText, itemRow, saveItem, type Item } from '../../lib/items/items'
import { linkItem } from '../../lib/systems/systems'

type Props = {
  item: Item | null
  /** a new item made from a system's page is linked to that system right away */
  systemId?: string
  onClose: () => void
  onSaved: () => void
}

/**
 * A new library item, or a change to one. A new item with one price (not by colour) can take its first price here;
 * later prices, and every price of an item priced by colour, are added from the item card.
 */
export default function ItemDialog({ item, systemId, onClose, onSaved }: Props) {
  const categories = useList('item_categories')
  const units = useList('units')
  const suppliers = useList('suppliers')
  const [form, setForm] = useState(emptyItemForm(item ?? undefined))
  const [price, setPrice] = useState('')
  const [validFrom, setValidFrom] = useState(todayISO)
  // set once the item itself is saved, so a retry after a failed price doesn't make the item twice
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  // once an item has a price, the unit that price is for can't change
  const priced = item?.current_price !== null && item?.current_price !== undefined
  const unitOptions = choices(units.data, form.purchaseUnitId).concat(
    choices(units.data, form.usageUnitId).filter((u) => u.id === form.usageUnitId && u.id !== form.purchaseUnitId),
  )

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = itemRow(form)
    if ('error' in built) return setError(built.error)
    const first = item || form.variesByColor ? null : firstPrice(price, validFrom)
    if (first && 'error' in first) return setError(first.error)
    setBusy(true)
    let id = createdId
    if (!id) {
      const saved = await saveItem(built.row, item?.id)
      if (saved.error) {
        setBusy(false)
        return setError(itemErrorText(saved.error.message))
      }
      id = saved.data.id
      if (!item) setCreatedId(id)
      const linked = systemId && !item ? await linkItem(systemId, id) : null
      if (linked?.error) {
        setBusy(false)
        return setError('الصنف اتحفظ لكن ما اتربطش بالنظام، اربطه من صفحة النظام')
      }
    }
    const priced = first ? await addPrice({ ...first.row, material_id: id }) : null
    setBusy(false)
    if (priced?.error) return setError('الصنف اتحفظ لكن السعر ما اتسجلش، دوس حفظ تاني')
    onSaved()
  }

  const unitSelect = (label: string, value: string, key: 'purchaseUnitId' | 'usageUnitId', locked = false) => (
    <label className="field">
      <span>{label}</span>
      <select value={value} disabled={locked} onChange={(e) => set({ [key]: e.target.value })}>
        <option value="">اختار</option>
        {(key === 'purchaseUnitId' ? choices(units.data, value) : unitOptions).map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <Dialog title={item ? 'تعديل صنف' : 'صنف جديد'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <div className="field-row">
          <label className="field">
            <span>الكود</span>
            <input
              value={item?.code ?? ''}
              placeholder="بيتولد لوحده عند الحفظ"
              dir={item ? 'ltr' : undefined}
              readOnly
            />
          </label>
          <label className="field">
            <span>الاسم</span>
            <input value={form.name} onChange={(e) => set({ name: e.target.value })} required />
          </label>
        </div>
        <label className="field">
          <span>التصنيف</span>
          <select value={form.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">اختار</option>
            {choices(categories.data, form.categoryId).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="field-row">
          {unitSelect('وحدة الشراء (السعر بيبقى لكل)', form.purchaseUnitId, 'purchaseUnitId', priced)}
          {unitSelect('وحدة الاستخدام', form.usageUnitId, 'usageUnitId')}
        </div>
        <label className="field">
          <span>كام وحدة استخدام في وحدة الشراء الواحدة</span>
          <input value={form.factor} onChange={(e) => set({ factor: e.target.value })} inputMode="decimal" dir="ltr" />
        </label>
        {priced && <p className="muted small">الصنف ليه أسعار، فوحدة الشراء وطريقة التسعير باللون مش بيتغيروا.</p>}
        <div className="field-row">
          <label className="field">
            <span>طول العود (مم)</span>
            <input
              value={form.barLength}
              onChange={(e) => set({ barLength: e.target.value })}
              inputMode="numeric"
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>وزن المتر (كجم)</span>
            <input
              value={form.weight}
              onChange={(e) => set({ weight: e.target.value })}
              inputMode="decimal"
              dir="ltr"
            />
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={form.variesByColor}
            disabled={priced}
            onChange={(e) => set({ variesByColor: e.target.checked })}
          />
          <span>سعره بيختلف باللون (كل لون له سعر كامل، وبدون سعر اللون مفيش تسعير)</span>
        </label>
        {!item &&
          (form.variesByColor ? (
            <p className="muted small">سعر الصنف ده بيتحط لكل لون من بطاقة الصنف بعد الحفظ.</p>
          ) : (
            <div className="field-row">
              <label className="field">
                <span>
                  السعر (اختياري، لكل {units.data?.find((u) => u.id === form.purchaseUnitId)?.name ?? 'وحدة الشراء'})
                </span>
                <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" dir="ltr" />
              </label>
              <label className="field">
                <span>يبدأ من</span>
                <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
              </label>
            </div>
          ))}
        <label className="field">
          <span>المورد الافتراضي (اختياري)</span>
          <select value={form.defaultSupplierId} onChange={(e) => set({ defaultSupplierId: e.target.value })}>
            <option value="">من غير</option>
            {choices(suppliers.data, form.defaultSupplierId).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        {item && (
          <label className="check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
            <span>شغّال (لو اتشالت العلامة، الصنف مش هيظهر في العروض الجديدة)</span>
          </label>
        )}
        <FormActions busy={busy} error={error} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
