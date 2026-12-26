import { useState, type FormEvent } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { emptySystemForm, saveSystem, systemRow, type System } from '../../lib/systems/systems'
import { useList } from '../../lib/lists/useList'

type Props = { system: System | null; onClose: () => void; onSaved: (id: string) => void }

export default function SystemDialog({ system, onClose, onSaved }: Props) {
  const families = useList('material_families')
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
    if (err) return setError(err.code === '23505' ? 'الاسم ده مستخدم لقطاع تاني' : 'ما اتحفظش، جرّب تاني')
    onSaved(data.id)
  }

  return (
    <Dialog title={system ? 'تعديل قطاع' : 'قطاع جديد'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <ChoiceSelect
          label="نوع الخامة"
          value={form.familyId}
          entries={families.data}
          onChange={(familyId) => set({ familyId })}
        />
        <div className="field-row">
          <label className="field">
            <span>اسم القطاع</span>
            <input value={form.name} onChange={(e) => set({ name: e.target.value })} required />
          </label>
          <label className="field">
            <span>الشركة (اختياري)</span>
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
            <span>شغّال (القطاع الموقوف مش بيظهر في الاختيارات الجديدة)</span>
          </label>
        )}
        <FormActions busy={busy} error={error} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
