import { useState, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import ChoiceSelect from '../../components/ChoiceSelect'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { fetchList } from '../../lib/lists/lists'
import { emptyModelForm, modelRow, saveModel, type Model } from '../../lib/models/models'
import { fetchSystems } from '../../lib/systems/systems'

type Props = { model: Model | null; onClose: () => void; onSaved: () => void }

/** A model: its system, type, opening method, sashes, size limits, description and free properties. */
export default function ModelDialog({ model, onClose, onSaved }: Props) {
  const systems = useAsync(fetchSystems)
  const types = useAsync(() => fetchList('product_types'))
  const openings = useAsync(() => fetchList('opening_types'))
  const [form, setForm] = useState(emptyModelForm(model ?? undefined))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  const text = (k: 'name' | 'sashCount' | 'description' | 'minWidth' | 'maxWidth' | 'minHeight' | 'maxHeight') => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }),
  })
  const setFeature = (i: number, patch: Partial<{ name: string; value: string }>) =>
    set({ features: form.features.map((f, j) => (j === i ? { ...f, ...patch } : f)) })
  const systemEntries = (systems.data ?? []).map((s) => ({
    id: s.id,
    name: `${s.name} (${s.family_name})`,
    sort: 0,
    is_active: s.is_active,
  }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = modelRow(form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await saveModel(built.row, model?.id)
    setBusy(false)
    if (err) return setError(err.code === '23505' ? 'الاسم ده مستخدم لموديل تاني' : 'ما اتحفظش، جرّب تاني')
    onSaved()
  }

  return (
    <Dialog title={model ? 'تعديل موديل' : 'موديل جديد'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>اسم الموديل</span>
          <input {...text('name')} required autoFocus />
        </label>
        <ChoiceSelect
          label="نظام القطاعات"
          value={form.systemId}
          entries={systemEntries}
          onChange={(systemId) => set({ systemId })}
        />
        <div className="field-row">
          <ChoiceSelect
            label="النوع"
            value={form.productTypeId}
            entries={types.data}
            onChange={(productTypeId) => set({ productTypeId })}
          />
          <ChoiceSelect
            label="طريقة الفتح"
            value={form.openingTypeId}
            entries={openings.data}
            onChange={(openingTypeId) => set({ openingTypeId })}
          />
          <label className="field">
            <span>عدد الضلف</span>
            <input {...text('sashCount')} inputMode="numeric" dir="ltr" />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>أقل عرض (سم)</span>
            <input {...text('minWidth')} inputMode="decimal" dir="ltr" />
          </label>
          <label className="field">
            <span>أقصى عرض (سم)</span>
            <input {...text('maxWidth')} inputMode="decimal" dir="ltr" />
          </label>
          <label className="field">
            <span>أقل ارتفاع (سم)</span>
            <input {...text('minHeight')} inputMode="decimal" dir="ltr" />
          </label>
          <label className="field">
            <span>أقصى ارتفاع (سم)</span>
            <input {...text('maxHeight')} inputMode="decimal" dir="ltr" />
          </label>
        </div>
        <label className="field">
          <span>الوصف</span>
          <textarea {...text('description')} rows={2} />
        </label>
        <fieldset className="page-stack">
          <legend>خصائص الموديل</legend>
          {form.features.map((f, i) => (
            <div className="field-row" key={i}>
              <input
                aria-label="اسم الخاصية"
                placeholder="الخاصية (مثلاً: الزجاج)"
                value={f.name}
                onChange={(e) => setFeature(i, { name: e.target.value })}
              />
              <input
                aria-label="قيمة الخاصية"
                placeholder="القيمة (مثلاً: مزدوج 6+12+6)"
                value={f.value}
                onChange={(e) => setFeature(i, { value: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-ghost"
                aria-label="شيل الخاصية"
                onClick={() => set({ features: form.features.filter((_, j) => j !== i) })}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => set({ features: [...form.features, { name: '', value: '' }] })}
          >
            <Plus size={16} aria-hidden="true" /> خاصية جديدة
          </button>
        </fieldset>
        {model && (
          <label className="check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
            <span>شغّال (الموديل الموقوف مش بيظهر في عروض الأسعار الجديدة)</span>
          </label>
        )}
        <FormActions busy={busy} error={error} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
