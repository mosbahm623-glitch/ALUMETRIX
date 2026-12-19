import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { choices, fetchList } from '../../lib/lists/lists'
import { emptySystemForm, saveSystem, systemRow, type System } from '../../lib/systems/systems'

type Props = { system: System | null; onClose: () => void; onSaved: (id: string) => void }

export default function SystemDialog({ system, onClose, onSaved }: Props) {
  const families = useAsync(() => fetchList('material_families'))
  const [form, setForm] = useState(emptySystemForm(system ?? undefined))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = systemRow(form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { data, error: err } = await saveSystem(built.row, system?.id)
    setBusy(false)
    if (err) return setError(err.code === '23505' ? 'الاسم ده مستخدم لنظام تاني' : 'ما اتحفظش، جرّب تاني')
    onSaved(data.id)
  }

  return (
    <Dialog title={system ? 'تعديل نظام' : 'نظام جديد'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>نوع الخامة</span>
          <select value={form.familyId} onChange={(e) => set({ familyId: e.target.value })}>
            <option value="">اختار</option>
            {choices(families.data, form.familyId).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <div className="field-row">
          <label className="field">
            <span>اسم النظام</span>
            <input value={form.name} onChange={(e) => set({ name: e.target.value })} required />
          </label>
          <label className="field">
            <span>الشركة المنتجة</span>
            <input value={form.maker} onChange={(e) => set({ maker: e.target.value })} />
          </label>
        </div>
        <label className="field">
          <span>ملاحظات</span>
          <input value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
        {system && (
          <label className="check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
            <span>شغّال (النظام الموقوف مش بيظهر في الاختيارات الجديدة)</span>
          </label>
        )}
        <FormActions busy={busy} error={error} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
