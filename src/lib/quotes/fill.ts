import { supabase } from '../supabase'
import type { ModelSnapshot } from '../database.variables'
import { numberOrNull } from '../core/format'
import { evaluate, mergeVars, readable, type FormulaVar, type WindowSize } from '../core/formula'
import { lineErrorText } from './quotes'

/** What one item would cost on a quote line now, or why it can't be on one. */
export type ItemPrice = {
  material_id: string
  unit: string
  conversion_factor: number | null
  has_bar: boolean
  needs_color: boolean
  net_price: number | null
  problem: string | null
}
export const fetchItemPrices = (itemIds: string[], colorId: string | null) =>
  supabase.rpc('price_items', { p_items: itemIds, p_color: colorId })

/** One component of the model as it would be on the quote: a quantity and its value, or the reason it is left out. */
export type FillRow = {
  id: string
  component: string
  item: { id: string; code: string; name: string } | null
  /** as people read it: the variables by their names */
  formula: string | null
  /** the waste percent added to the formula's result (profiles only), 0 for the rest */
  waste: number
  quantity: number
  unit: string
  price: number
  value: number
  needsColor: boolean
  problem: string | null
}

const round = (n: number, digits: number) => Math.round((n + Number.EPSILON) * 10 ** digits) / 10 ** digits

/** A component's own numbers in the frozen copy. */
const ownVars = (c: ModelSnapshot['components'][number]): FormulaVar[] =>
  c.values
    .filter((v) => v.kind === 'number')
    .map((v) => ({ code: v.code, name: v.name, unit: v.unit, value: numberOrNull(v.value) }))

/**
 * The model's components worked out for one window. A formula gives the quantity in the item's usage unit; profiles get
 * the waste percent; the result is turned into the unit the item is bought and priced in, to two decimals.
 */
export function fillRows(
  components: ModelSnapshot['components'],
  size: WindowSize,
  modelVars: FormulaVar[],
  wastePercent: number,
  prices: ItemPrice[],
): FillRow[] {
  return components.map((c) => {
    const p = prices.find((x) => x.material_id === c.item?.id)
    const vars = mergeVars(modelVars, ownVars(c))
    const waste = p?.has_bar ? wastePercent : 0
    const row = {
      id: c.id,
      component: c.type.name,
      item: c.item,
      formula: c.quantity ? readable(c.quantity, vars) : null,
      waste,
      quantity: 0,
      unit: p?.unit ?? '',
      price: p?.net_price ?? 0,
      value: 0,
      needsColor: p?.needs_color ?? false,
      problem: null,
    }
    const left = (problem: string) => ({ ...row, problem })
    if (!c.item) return left('مالوش صنف من المكتبة')
    if (!c.quantity) return left('مالوش كمية في الموديل')
    const result = evaluate(c.quantity, size, vars)
    if ('error' in result) return left(result.error)
    if (!p) return left('الصنف مش موجود')
    if (p.conversion_factor === null) return left(lineErrorText('item has no conversion factor'))
    const quantity = round((result.value * (1 + waste / 100)) / p.conversion_factor, 2)
    if (quantity <= 0) return left('الكمية طلعت صفر أو أقل، راجع المعادلة')
    if (p.problem !== null || p.net_price === null) return { ...left(lineErrorText(p.problem ?? '')), quantity }
    return { ...row, quantity, value: round(quantity * p.net_price, 2) }
  })
}

/**
 * The chosen rows as the quote's lines, in place of the ones the model gave before, together or not at all. Lines added
 * by hand stay. The database sets the prices, and remembers the size and the choices the quantities were for.
 */
export const fillQuote = (quoteId: string, rows: FillRow[], colorId: string | null) =>
  supabase.rpc('fill_quote', {
    p_quote: quoteId,
    p_lines: rows.map((r) => ({
      component_id: r.id,
      material_id: r.item!.id,
      quantity: r.quantity,
      color_id: r.needsColor ? colorId : null,
    })),
  })
