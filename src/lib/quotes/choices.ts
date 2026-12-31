import type { ModelSnapshot } from '../database.variables'
import type { Line } from './quotes'

type Input = { variable_id: string; value: string }
type Component = ModelSnapshot['components'][number]

/**
 * The model's components by the choices made on the quote (single or double glass...): the ones that count for this
 * window, the ones that belong to another choice, and the names of the choices not made yet that some component needs.
 */
export function chosenComponents(snapshot: ModelSnapshot, inputs: Input[]) {
  const picked = (c: Component) => inputs.find((i) => i.variable_id === c.only?.variable_id)?.value
  const waiting = snapshot.components.filter((c) => c.only && !picked(c))
  return {
    counted: snapshot.components.filter((c) => !c.only || picked(c) === c.only.option_id),
    others: snapshot.components.filter((c) => c.only && picked(c) && picked(c) !== c.only.option_id),
    missing: snapshot.variables
      .filter((v) => waiting.some((c) => c.only?.variable_id === v.variable_id))
      .map((v) => v.name),
  }
}

/** The lines left on the quote from a choice that was changed since: their item belongs only to another choice. */
export function leftoverLines<L extends Pick<Line, 'material_id'>>(
  snapshot: ModelSnapshot,
  inputs: Input[],
  lines: L[],
) {
  const { counted, others } = chosenComponents(snapshot, inputs)
  const has = (list: Component[], id: string) => list.some((c) => c.item?.id === id)
  return lines.filter((l) => has(others, l.material_id) && !has(counted, l.material_id))
}
