import { useState, type FormEvent } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import FormActions from '../../components/FormActions'
import type { ListEntry } from '../../lib/lists/lists'
import {
  componentArgs,
  emptyComponentForm,
  propertiesOf,
  saveComponent,
  type ComponentProperty,
  type ModelComponent,
} from '../../lib/modelcomponents/modelcomponents'

type Props = {
  modelId: string
  component: ModelComponent | null
  types: ListEntry[] | null
  /** the items library as pick-list entries */
  items: ListEntry[]
  properties: ComponentProperty[] | null
  onClose: () => void
  onSaved: () => void
}

/** One component of a model: its type, the item it uses from the library, a note and its type's property values. */
export default function ComponentForm({ modelId, component, types, items, properties, onClose, onSaved }: Props) {
  const [form, setForm] = useState(emptyComponentForm(component ?? undefined))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const shown = propertiesOf(properties, form.typeId, form)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = componentArgs(form, modelId, shown, component?.id)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await saveComponent(built.args)
    setBusy(false)
    if (err) return setError('ما اتحفظش، جرّب تاني')
    onSaved()
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <div className="field-row">
        <ChoiceSelect
          label="نوع المكوّن"
          value={form.typeId}
          entries={types}
          onChange={(typeId) => setForm({ ...form, typeId })}
        />
        <ChoiceSelect
          label="الصنف من المكتبة"
          value={form.materialId}
          entries={items}
          empty="من غير صنف"
          onChange={(materialId) => setForm({ ...form, materialId })}
        />
      </div>
      {shown.map((p) => (
        <label className="field" key={p.id}>
          <span>{p.name}</span>
          <input
            value={form.values[p.id] ?? ''}
            inputMode={p.kind === 'number' ? 'decimal' : undefined}
            dir={p.kind === 'number' ? 'ltr' : undefined}
            onChange={(e) => setForm({ ...form, values: { ...form.values, [p.id]: e.target.value } })}
          />
        </label>
      ))}
      <label className="field">
        <span>ملاحظات</span>
        <textarea value={form.notes} rows={2} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </label>
      <FormActions busy={busy} error={error} onCancel={onClose} />
    </form>
  )
}
