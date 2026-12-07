import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import {
  KIND_LABEL,
  materialRow,
  saveMaterial,
  UNIT_LABEL,
  UNITS_FOR,
  type Kind,
  type Material,
  type MaterialForm,
  type Unit,
} from '../../lib/materials/materials'

type Props = { material: Material | null; kind: Kind; onClose: () => void; onSaved: () => void }

export default function MaterialDialog({ material, kind, onClose, onSaved }: Props) {
  const [form, setForm] = useState<MaterialForm>({
    kind: material?.kind ?? kind,
    code: material?.code ?? '',
    name: material?.name ?? '',
    unit: material?.unit ?? UNITS_FOR[material?.kind ?? kind][0],
    barLength: material?.bar_length_mm?.toString() ?? '',
    weight: material?.weight_kg_per_m?.toString() ?? '',
    isActive: material?.is_active ?? true,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // once a material has a price, what the price means (kind and unit) can't change
  const locked = material?.current_price !== null && material?.current_price !== undefined
  const profile = form.kind === 'profile'

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = materialRow(form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await saveMaterial(built.row, material?.id)
    setBusy(false)
    if (err) return setError(err.code === '23505' ? 'الكود ده مستخدم لخامة تانية' : 'ما اتحفظش، جرّب تاني')
    onSaved()
  }

  return (
    <Dialog title={material ? 'تعديل خامة' : 'خامة جديدة'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>النوع</span>
          <select
            value={form.kind}
            disabled={locked}
            onChange={(e) => {
              const k = e.target.value as Kind
              setForm({ ...form, kind: k, unit: UNITS_FOR[k][0] })
            }}
          >
            {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <div className="field-row">
          <label className="field">
            <span>الكود</span>
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} dir="ltr" required />
          </label>
          <label className="field">
            <span>الاسم</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
        </div>
        <label className="field">
          <span>السعر بيبقى لكل</span>
          <select
            value={form.unit}
            disabled={locked}
            onChange={(e) => setForm({ ...form, unit: e.target.value as Unit })}
          >
            {UNITS_FOR[form.kind].map((u) => (
              <option key={u} value={u}>
                {UNIT_LABEL[u]}
              </option>
            ))}
          </select>
        </label>
        {locked && <p className="muted small">الخامة ليها أسعار، فنوعها ووحدة سعرها مش بيتغيروا.</p>}
        {profile && (
          <div className="field-row">
            <label className="field">
              <span>طول العود (مم)</span>
              <input
                value={form.barLength}
                onChange={(e) => setForm({ ...form, barLength: e.target.value })}
                inputMode="numeric"
                dir="ltr"
                required
              />
            </label>
            <label className="field">
              <span>وزن المتر (كجم)</span>
              <input
                value={form.weight}
                onChange={(e) => setForm({ ...form, weight: e.target.value })}
                inputMode="decimal"
                dir="ltr"
                required={form.unit === 'kg'}
              />
            </label>
          </div>
        )}
        {material && (
          <label className="check">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            <span>شغّالة (لو اتشالت العلامة، الخامة مش هتظهر في العروض الجديدة)</span>
          </label>
        )}
        <FormActions busy={busy} error={error} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
