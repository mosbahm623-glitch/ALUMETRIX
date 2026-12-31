import type { Variable, VariableOption } from './variables'
import { variablesForModel } from './variables'

/** The options picked on the quotes of a model, as pick-list entries: "نوع الزجاج: دبل". */
export const quoteOptionEntries = (
  all: Variable[],
  options: VariableOption[] | null,
  model: { product_type_id: string; opening_type_id: string },
) =>
  variablesForModel(all, { productTypeId: model.product_type_id, openingTypeId: model.opening_type_id })
    .filter((v) => v.source === 'input' && v.kind === 'choice')
    .flatMap((v) =>
      (options ?? [])
        .filter((o) => o.variable_id === v.id)
        .map((o) => ({ id: o.id, name: `${v.name}: ${o.name}`, sort: 0, is_active: o.is_active })),
    )
