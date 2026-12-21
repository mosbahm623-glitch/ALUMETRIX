import { useState, type FormEvent } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import VariableInputs from '../../components/VariableInputs'
import { useAsync } from '../../lib/core/useAsync'
import { fetchUnits } from '../../lib/lists/lists'
import { useList } from '../../lib/lists/useList'
import { emptyModelForm, modelRow, saveModel, type Model } from '../../lib/models/models'
import { fetchSystems } from '../../lib/systems/systems'
import {
  fetchModelVariables,
  fetchOptions,
  fetchVariables,
  modelEntries,
  modelValueArgs,
  saveModelVariables,
  variablesForModel,
  type VarValues,
} from '../../lib/variables/variables'

type Props = { model: Model | null; onClose: () => void; onSaved: () => void }

/** A model: its system, type, opening method, description and the variables that apply to it (fixed values and size limits). */
export default function ModelDialog({ model, onClose, onSaved }: Props) {
  const systems = useAsync(fetchSystems)
  const types = useList('product_types')
  const openings = useList('opening_types')
  const variables = useAsync(fetchVariables)
  const options = useAsync(fetchOptions)
  const units = useAsync(fetchUnits)
  const saved = useAsync(fetchModelVariables)
  const [form, setForm] = useState(emptyModelForm(model ?? undefined))
  const [edits, setEdits] = useState<VarValues>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  const text = (k: 'name' | 'description') => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }),
  })
  // what the person typed over what is saved
  const values: VarValues = { ...(model ? modelEntries(saved.data, model.id) : {}), ...edits }
  const shown = variablesForModel(
    variables.data,
    { productTypeId: form.productTypeId, openingTypeId: form.openingTypeId },
    (id) => id in values,
  )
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
    const vals = modelValueArgs(shown, values)
    if ('error' in vals) return setError(vals.error)
    if (!variables.data || !saved.data) return setError('استنى لحد ما المتغيرات تتحمّل')
    setBusy(true)
    const { data, error: err } = await saveModel(built.row, model?.id)
    const { error: varErr } = !err && data ? await saveModelVariables(data.id, vals.args) : { error: null }
    setBusy(false)
    if (err) return setError(err.code === '23505' ? 'الاسم ده مستخدم لموديل تاني' : 'ما اتحفظش، جرّب تاني')
    if (varErr) return setError('الموديل اتحفظ لكن القيم ما اتحفظتش. افتحه وجرّب تاني')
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
        </div>
        <VariableInputs
          variables={shown}
          values={values}
          onChange={setEdits}
          options={options.data}
          units={units.data}
          mode="limits"
        />
        <label className="field">
          <span>الوصف</span>
          <textarea {...text('description')} rows={2} />
        </label>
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
