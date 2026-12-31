import { useCallback, useState } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import LoadFailed from '../../components/LoadFailed'
import { useAsync } from '../../lib/core/useAsync'
import { money, num } from '../../lib/core/format'
import { useList } from '../../lib/lists/useList'
import type { ModelSnapshot } from '../../lib/database.variables'
import { fetchItemPrices, fillQuote, fillRows } from '../../lib/quotes/fill'
import { windowSize } from '../../lib/core/formula'
import type { Line, Quote } from '../../lib/quotes/quotes'
import { fetchSettings } from '../../lib/settings/settings'
import { snapshotFormulaVars } from '../../lib/variables/formulaVars'
import { refreshQuoteModel } from '../../lib/variables/variables'

type Props = {
  quote: Quote & { width_cm: number; height_cm: number; model_snapshot: ModelSnapshot }
  /** the components counted for the choices made on the quote */
  components: ModelSnapshot['components']
  inputs: { variable_id: string; value: string }[]
  lines: Line[]
  /** the sum of the tax rates the quote adds, in percent */
  taxRate: number
  onClose: () => void
  /** the quote changed: its lines, or its copy of the model */
  onChanged: () => void
}

/** Every component of the quote's model with its quantity and value for this window, to look over before adding them. */
export default function FillFromModel({ quote, components, inputs, lines, taxRate, onClose, onChanged }: Props) {
  const settings = useAsync(fetchSettings)
  const colors = useList('colors')
  // the lines the model gave before (replaced now), and the ones added by hand (left as they are)
  const before = lines.filter((l) => l.component_id !== null)
  const byHand = lines.filter((l) => l.component_id === null)
  // null until the person picks one: the colour used before, else the factory's base colour
  const [picked, setPicked] = useState<string | null>(null)
  const colorId = picked ?? before.find((l) => l.color_id)?.color_id ?? settings.data?.base_color_id ?? ''
  const itemIds = components.flatMap((c) => (c.item ? [c.item.id] : [])).join(',')
  const loadPrices = useCallback(
    () => fetchItemPrices(itemIds ? itemIds.split(',') : [], colorId || null),
    [itemIds, colorId],
  )
  const prices = useAsync(loadPrices)
  // rows the person switched from how they start: on, or off when the item was added by hand already
  const [switched, setSwitched] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const size = windowSize(quote.width_cm, quote.height_cm)
  const vars = snapshotFormulaVars(quote.model_snapshot, inputs)
  const rows = fillRows(components, size, vars, settings.data?.waste_percent ?? 0, prices.data ?? [])
  const onQuote = (itemId?: string) => byHand.some((l) => l.material_id === itemId)
  const chosen = rows.filter((r) => !r.problem && onQuote(r.item?.id) === switched.includes(r.id))
  const one = chosen.reduce((sum, r) => sum + r.value, 0)
  const all = one * quote.window_count
  const noQuantities = components.every((c) => !c.quantity)

  async function run(action: PromiseLike<{ error: unknown }>, failed: string) {
    setBusy(true)
    const { error: err } = await action
    setBusy(false)
    setError(err ? failed : null)
    if (!err) onChanged()
    return !err
  }
  async function add() {
    if (chosen.length === 0) return setError('مفيش مكوّن متعلّم عشان يتضاف')
    if (await run(fillQuote(quote.id, chosen, colorId || null), 'ما اتضافتش، جرّب تاني')) onClose()
  }

  return (
    <Dialog
      title="املأ من الموديل"
      subtitle={`${quote.model_snapshot.model.name} · ${num(quote.width_cm)} × ${num(quote.height_cm)} سم`}
      onClose={onClose}
    >
      {noQuantities ? (
        <div className="page-stack">
          <p className="msg msg-error" role="alert">
            نسخة الموديل اللي في العرض ده مفيهاش كميات. اكتب كمية كل مكوّن من «الموديلات»، وبعدين حدّث الموديل هنا.
          </p>
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={() =>
              void run(refreshQuoteModel(quote.id), 'ما اتحدّثش: ممكن المقاس يكون برا حدود الموديل. جرّب تاني.')
            }
          >
            حدّث الموديل في العرض ده
          </button>
          {error && <p className="msg msg-error">{error}</p>}
        </div>
      ) : settings.loading || prices.loading ? (
        <p className="muted">بيحسب...</p>
      ) : settings.failed || !settings.data || prices.failed ? (
        <LoadFailed
          what="الأسعار"
          onRetry={() => {
            settings.reload()
            prices.reload()
          }}
        />
      ) : (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          {before.length > 0 && (
            <p className="muted small">
              الخامات اللي دخلت من الموديل قبل كده هتتبدّل بدول. لو كنت عدّلت فيها كمية أو سعر بإيدك، هيرجع للمحسوب ولسعر
              القايمة. الخامات اللي ضفتها بنفسك مش هتتغير.
            </p>
          )}
          {rows.some((r) => r.needsColor) && (
            <ChoiceSelect label="اللون" value={colorId} entries={colors.data} onChange={setPicked} />
          )}
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>المكوّن</th>
                  <th>الكمية</th>
                  <th>السعر</th>
                  <th>القيمة</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={chosen.includes(r) ? undefined : 'row-off'}>
                    <td>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={chosen.includes(r)}
                          disabled={r.problem !== null}
                          onChange={() =>
                            setSwitched(
                              switched.includes(r.id) ? switched.filter((x) => x !== r.id) : [...switched, r.id],
                            )
                          }
                        />
                        <span>{r.component}</span>
                      </label>
                      {r.item && <div className="muted small">{r.item.name}</div>}
                      {r.problem && <div className="price-change">مش هيتضاف: {r.problem}</div>}
                      {!r.problem && onQuote(r.item?.id) && <div className="price-change">موجود في العرض</div>}
                    </td>
                    <td>
                      {r.quantity > 0 && `${num(r.quantity)} ${r.unit}`}
                      {r.formula && <div className="muted small">{r.formula}</div>}
                      {r.formula && r.waste > 0 && <div className="muted small">+ هدر {num(r.waste)}%</div>}
                    </td>
                    <td>{!r.problem && money(r.price)}</td>
                    <td>{!r.problem && money(r.value)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={3}>إجمالي المتعلّم لشباك واحد (قبل الضريبة)</th>
                  <th>{money(one)}</th>
                </tr>
                {quote.window_count > 1 && (
                  <tr>
                    <th colSpan={3}>لـ {quote.window_count} شبابيك (قبل الضريبة)</th>
                    <th>{money(all)}</th>
                  </tr>
                )}
                {quote.price_display !== 'net_only' && taxRate > 0 && (
                  <tr>
                    <th colSpan={3}>الإجمالي شامل الضريبة ({num(taxRate)}%)</th>
                    <th>{money(all * (1 + taxRate / 100))}</th>
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
          <FormActions
            busy={busy}
            error={error}
            onCancel={onClose}
            submitLabel={before.length > 0 ? `حدّث خامات العرض (${chosen.length})` : `ضيف ${chosen.length} للعرض`}
          />
        </form>
      )}
    </Dialog>
  )
}
