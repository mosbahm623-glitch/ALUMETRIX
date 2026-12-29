import { useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthProvider'
import ChoiceSelect from '../../components/ChoiceSelect'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { useList } from '../../lib/lists/useList'
import { todayISO } from '../../lib/core/format'
import { createItem, emptyItemForm, itemErrorText, itemRow, updateItem, type Item } from '../../lib/items/items'
import { emptyPriceForm, priceRows } from '../../lib/items/prices'
import PriceFields from './PriceFields'

type Props = {
  item: Item | null
  /** a new item made from a system's page is linked to that system right away */
  systemId?: string
  onClose: () => void
  /** gets the code of the item that was saved */
  onSaved: (code: string) => void
}

/**
 * A new library item with its prices (every colour at once), or a change to an item. Later prices are added from the
 * item card. Only admin and owner may price: anyone else's new item waits for a price.
 */
export default function ItemDialog({ item, systemId, onClose, onSaved }: Props) {
  const { isStaff } = useAuth()
  const categories = useList('item_categories')
  const units = useList('units')
  const suppliers = useList('suppliers')
  const [form, setForm] = useState(emptyItemForm(item ?? undefined))
  const [prices, setPrices] = useState(() => emptyPriceForm(todayISO()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  // once an item has a price, the unit that price is for can't change
  const priced = item?.current_price !== null && item?.current_price !== undefined
  const hasBar = categories.data?.find((c) => c.id === form.categoryId)?.has_bar ?? false
  const unitName = units.data?.find((u) => u.id === form.purchaseUnitId)?.name ?? 'وحدة'

  async function save() {
    // without the categories it is not known whether the item is a bar, and its length would be lost
    if (!categories.data) return { error: 'التصنيفات لسه بتحمّل، جرّب تاني' }
    const built = itemRow(form, hasBar)
    if ('error' in built) return built
    if (item) {
      const { error: err } = await updateItem(built.row, item.id)
      return err ? { error: itemErrorText(err.message) } : { code: item.code }
    }
    const first = isStaff ? priceRows(form.variesByColor, prices) : { rows: [] }
    if ('error' in first) return first
    const { data, error: err } = await createItem(built.row, first.rows, systemId)
    return err ? { error: itemErrorText(err.message) } : { code: data }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const result = await save()
    setBusy(false)
    if ('error' in result) return setError(result.error)
    onSaved(result.code)
  }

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
        <ChoiceSelect
          label="التصنيف"
          value={form.categoryId}
          entries={categories.data}
          onChange={(categoryId) => set({ categoryId })}
        />
        {priced ? (
          <p className="muted small">الوحدة: {unitName}. الصنف ليه أسعار، فالوحدة وطريقة التسعير باللون مش بيتغيروا.</p>
        ) : (
          <ChoiceSelect
            label="الوحدة (السعر بيبقى لكل)"
            value={form.purchaseUnitId}
            entries={units.data}
            onChange={(purchaseUnitId) => set({ purchaseUnitId })}
          />
        )}
        <label className="check">
          <input type="checkbox" checked={form.otherUnit} onChange={(e) => set({ otherUnit: e.target.checked })} />
          <span>بيتستخدم بوحدة تانية غير اللي بيتشتري بيها</span>
        </label>
        {form.otherUnit && (
          <div className="field-row">
            <ChoiceSelect
              label="وحدة الاستخدام"
              value={form.usageUnitId}
              entries={units.data}
              onChange={(usageUnitId) => set({ usageUnitId })}
            />
            <label className="field">
              <span>كام وحدة استخدام في كل {unitName}</span>
              <input
                value={form.factor}
                onChange={(e) => set({ factor: e.target.value })}
                placeholder="لسه ما اتحددش"
                inputMode="decimal"
                dir="ltr"
              />
            </label>
          </div>
        )}
        {hasBar && (
          <div className="field-row">
            <label className="field">
              <span>طول العود (متر)</span>
              <input
                value={form.barLength}
                onChange={(e) => set({ barLength: e.target.value })}
                inputMode="decimal"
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
        )}
        {!priced && (
          <label className="check">
            <input
              type="checkbox"
              checked={form.variesByColor}
              onChange={(e) => set({ variesByColor: e.target.checked })}
            />
            <span>سعره بيختلف باللون</span>
          </label>
        )}
        {!item &&
          (isStaff ? (
            <PriceFields variesByColor={form.variesByColor} unit={unitName} form={prices} onChange={setPrices} />
          ) : (
            <p className="muted small">الصنف مش هيظهر في العروض غير لما الأدمن أو المالك يحط سعره.</p>
          ))}
        <ChoiceSelect
          label="المورد الافتراضي (اختياري)"
          value={form.defaultSupplierId}
          entries={suppliers.data}
          onChange={(defaultSupplierId) => set({ defaultSupplierId })}
          empty="من غير"
        />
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
