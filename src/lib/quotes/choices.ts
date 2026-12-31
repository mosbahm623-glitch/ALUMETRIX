import type { ModelSnapshot } from '../database.variables'
import type { Line } from './quotes'

type Input = { variable_id: string; value: string }
type Component = ModelSnapshot['components'][number]

/**
 * The model's components by the choices made on the quote (single or double glass...): the ones that count for this
 * window, and the names of the choices not made yet that some component needs.
 */
export function chosenComponents(snapshot: ModelSnapshot, inputs: Input[]) {
  const picked = (c: Component) => inputs.find((i) => i.variable_id === c.only?.variable_id)?.value
  const waiting = snapshot.components.filter((c) => c.only && !picked(c))
  return {
    counted: snapshot.components.filter((c) => !c.only || picked(c) === c.only.option_id),
    missing: snapshot.variables
      .filter((v) => waiting.some((c) => c.only?.variable_id === v.variable_id))
      .map((v) => v.name),
  }
}

/** What the model asks for and the quote does not have: choices not made, and components with no line of their own. */
export function missingParts(
  snapshot: ModelSnapshot,
  inputs: Input[],
  lines: Pick<Line, 'component_id' | 'material_id'>[],
): string[] {
  const { counted, missing } = chosenComponents(snapshot, inputs)
  // a line added by hand stands for the component that uses its item
  const has = (c: Component) =>
    lines.some((l) => (l.component_id === null ? l.material_id === c.item?.id : l.component_id === c.id))
  return [
    ...missing.map((name) => `اختيار ${name}`),
    ...counted.filter((c) => !has(c)).map((c) => c.item?.name ?? c.type.name),
  ]
}
