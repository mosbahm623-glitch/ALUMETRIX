import type { ModelSnapshot, SizeRole, VariableKind } from '../database.variables'
import { numberOrNull } from '../core/format'
import type { FormulaVar } from '../core/formula'
import { entryOf, variablesForModel, type ModelVariableValue, type Variable, type VarValues } from './variables'

/** The window's own width and height are not here: formulas have them by name, in metres. */
const isNumber = (v: { kind: VariableKind; size_role?: SizeRole | null }) => v.kind === 'number' && !v.size_role
const unitName = (v: Variable, units: { id: string; name: string }[] | null) =>
  (units ?? []).find((u) => u.id === v.unit_id)?.name ?? null

/** The numbers a model gives its formulas: its fixed values, and its inputs (no value yet: typed with each quote). */
export function modelFormulaVars(
  all: Variable[],
  rows: ModelVariableValue[],
  model: { id: string; product_type_id: string; opening_type_id: string },
  units: { id: string; name: string }[] | null,
): FormulaVar[] {
  const own = { productTypeId: model.product_type_id, openingTypeId: model.opening_type_id }
  // a stopped variable that the model still holds stays, as it does in the quote's copy
  return variablesForModel(all, own, (id) => rows.some((r) => r.model_id === model.id && r.variable_id === id))
    .filter(isNumber)
    .flatMap((v) => {
      const typed = rows.find((r) => r.model_id === model.id && r.variable_id === v.id)?.value
      const value = v.source === 'input' ? null : numberOrNull(typed ?? '')
      if (value === null && v.source === 'fixed') return []
      return [{ code: v.code, name: v.name, unit: unitName(v, units), value }]
    })
}

/** The numbers typed on the component itself. */
export const componentFormulaVars = (
  shown: Variable[],
  values: VarValues,
  units: { id: string; name: string }[] | null,
): FormulaVar[] =>
  shown.filter(isNumber).flatMap((v) => {
    const value = numberOrNull(entryOf(values, v.id).value)
    return value === null ? [] : [{ code: v.code, name: v.name, unit: unitName(v, units), value }]
  })

/** The numbers a quote's frozen copy of its model gives, with the inputs typed on the quote. */
export const snapshotFormulaVars = (
  snapshot: ModelSnapshot,
  inputs: { variable_id: string; value: string }[],
): FormulaVar[] =>
  snapshot.variables.filter(isNumber).map((v) => {
    const text = v.source === 'input' ? inputs.find((i) => i.variable_id === v.variable_id)?.value : v.value
    return { code: v.code, name: v.name, unit: v.unit, value: numberOrNull(text ?? '') }
  })
