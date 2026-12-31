import type { ListEntry } from '../lib/lists/lists'
import { entryOf, type VarEntry, type VarValues, type Variable, type VariableOption } from '../lib/variables/variables'

type Props = {
  variables: Variable[]
  values: VarValues
  onChange: (values: VarValues) => void
  options: VariableOption[] | null
  units: ListEntry[] | null
  /** "limits": a lowest and a highest for each input variable (a model); "value": one value each */
  mode: 'value' | 'limits'
}

/** One field per variable, by its kind: number, text, yes/no, a pick from its options, or (for a model input) limits. */
export default function VariableInputs({ variables, values, onChange, options, units, mode }: Props) {
  const unitOf = (v: Variable) => (units ?? []).find((u) => u.id === v.unit_id)?.name
  const set = (v: Variable, patch: Partial<VarEntry>) =>
    onChange({ ...values, [v.id]: { ...entryOf(values, v.id), ...patch } })

  return (
    <>
      {variables.map((v) => {
        const e = entryOf(values, v.id)
        const label = `${v.name}${unitOf(v) ? ` (${unitOf(v)})` : ''}`
        // a choice made on the quote has nothing to set on the model
        if (mode === 'limits' && v.source === 'input' && v.kind === 'choice') return null
        if (mode === 'limits' && v.source === 'input') {
          return (
            <div className="field-row" key={v.id}>
              <label className="field">
                <span>{`أقل ${label}`}</span>
                <input
                  value={e.min}
                  inputMode="decimal"
                  dir="ltr"
                  onChange={(ev) => set(v, { min: ev.target.value })}
                />
              </label>
              <label className="field">
                <span>{`أقصى ${label}`}</span>
                <input
                  value={e.max}
                  inputMode="decimal"
                  dir="ltr"
                  onChange={(ev) => set(v, { max: ev.target.value })}
                />
              </label>
            </div>
          )
        }
        if (v.kind === 'yes_no') {
          return (
            <label className="check" key={v.id}>
              <input
                type="checkbox"
                checked={e.value === 'true'}
                onChange={(ev) => set(v, { value: ev.target.checked ? 'true' : '' })}
              />
              <span>{v.name}</span>
            </label>
          )
        }
        if (v.kind === 'choice') {
          return (
            <label className="field" key={v.id}>
              <span>{label}</span>
              <select value={e.value} onChange={(ev) => set(v, { value: ev.target.value })}>
                <option value="">اختار</option>
                {(options ?? [])
                  .filter((o) => o.variable_id === v.id && (o.is_active || o.id === e.value))
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
              </select>
            </label>
          )
        }
        const number = v.kind === 'number'
        return (
          <label className="field" key={v.id}>
            <span>{label}</span>
            <input
              value={e.value}
              inputMode={number ? 'decimal' : undefined}
              dir={number ? 'ltr' : undefined}
              onChange={(ev) => set(v, { value: ev.target.value })}
            />
          </label>
        )
      })}
    </>
  )
}
