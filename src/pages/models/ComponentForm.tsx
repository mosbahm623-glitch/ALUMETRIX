import { useState, type FormEvent } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import FormActions from '../../components/FormActions'
import type { ListEntry } from '../../lib/lists/lists'
import QuantityField from './QuantityField'
import VariableInputs from '../../components/VariableInputs'
import {
  componentArgs,
  emptyComponentForm,
  saveComponent,
  type ModelComponent,
} from '../../lib/modelcomponents/modelcomponents'
import { mergeVars, type FormulaVar } from '../../lib/core/formula'
import { componentFormulaVars } from '../../lib/variables/formulaVars'
import { variablesForComponent, type Variable, type VariableOption } from '../../lib/variables/variables'

type Props = {
  modelId: string
  component: ModelComponent | null
  types: ListEntry[] | null
  /** the items library as pick-list entries */
  items: ListEntry[]
  variables: Variable[] | null
  /** the numbers the model gives its formulas */
  modelVars: FormulaVar[]
  /** the options picked on the model's quotes, for a component counted with one of them only */
  quoteOptions: ListEntry[]
  options: VariableOption[] | null
  units: ListEntry[] | null
  onClose: () => void
  onSaved: () => void
}

/** One component of a model: its type, the item it uses from the library, a note and its type's property values. */
export default function ComponentForm({
  modelId,
  component,
  types,
  items,
  variables,
  modelVars,
  quoteOptions,
  options,
  units,
  onClose,
  onSaved,
}: Props) {
  const [form, setForm] = useState(emptyComponentForm(component ?? undefined))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const shown = variablesForComponent(variables, form.typeId, (id) => !!form.values[id]?.value.trim())
  const formulaVars = mergeVars(modelVars, componentFormulaVars(shown, form.values, units))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = componentArgs(form, modelId, shown, formulaVars, component?.id)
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
      <QuantityField value={form.quantity} vars={formulaVars} onChange={(quantity) => setForm({ ...form, quantity })} />
      {(quoteOptions.length > 0 || form.onlyOptionId) && (
        <ChoiceSelect
          label="يتحسب إمتى"
          value={form.onlyOptionId}
          entries={quoteOptions}
          empty="دايمًا"
          onChange={(onlyOptionId) => setForm({ ...form, onlyOptionId })}
        />
      )}
      <label className="field">
        <span>كود المكوّن (للمعادلات بعدين، اختياري)</span>
        <input value={form.code} dir="ltr" onChange={(e) => setForm({ ...form, code: e.target.value })} />
      </label>
      <VariableInputs
        variables={shown}
        values={form.values}
        onChange={(values) => setForm({ ...form, values })}
        options={options}
        units={units}
        mode="value"
      />
      <label className="field">
        <span>ملاحظات</span>
        <textarea value={form.notes} rows={2} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </label>
      <FormActions busy={busy} error={error} onCancel={onClose} />
    </form>
  )
}
