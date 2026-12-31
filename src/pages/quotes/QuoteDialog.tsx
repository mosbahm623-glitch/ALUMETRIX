import { useCallback, useState, type FormEvent } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import LoadFailed from '../../components/LoadFailed'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { fetchCustomers } from '../../lib/customers/customers'
import { fetchUnits } from '../../lib/lists/lists'
import { fetchModels } from '../../lib/models/models'
import { modelSashes, SASH_CODE } from '../../lib/quotes/drawing'
import { quoteRow, saveQuote, type Quote } from '../../lib/quotes/quotes'
import VariableInputs from '../../components/VariableInputs'
import CustomerDialog from '../customers/CustomerDialog'
import {
  fetchModelVariables,
  fetchOptions,
  fetchQuoteInputs,
  fetchVariables,
  plainValueArgs,
  rangeText,
  saveQuoteInputs,
  variablesForModel,
  type VarValues,
} from '../../lib/variables/variables'

type Props = { quote: Quote | null; onClose: () => void; onSaved: (id: string) => void }

const text = (n: number | null) => (n === null ? '' : String(n))

/** The customer and the window as written on the quote. Nothing is calculated from the size. */
export default function QuoteDialog({ quote, onClose, onSaved }: Props) {
  const customers = useAsync(fetchCustomers)
  const models = useAsync(fetchModels)
  const variables = useAsync(fetchVariables)
  const modelValues = useAsync(fetchModelVariables)
  const options = useAsync(fetchOptions)
  const units = useAsync(fetchUnits)
  const quoteId = quote?.id
  const loadSaved = useCallback(
    () => (quoteId ? fetchQuoteInputs(quoteId) : Promise.resolve({ data: [], error: null })),
    [quoteId],
  )
  const saved = useAsync(loadSaved)
  const [inputs, setInputs] = useState<VarValues>({})
  const [form, setForm] = useState({
    customerId: quote?.customer_id ?? '',
    windowName: quote?.window_name ?? '',
    width: text(quote?.width_cm ?? null),
    height: text(quote?.height_cm ?? null),
    count: String(quote?.window_count ?? 1),
    sashes: text(quote?.sash_count ?? null) || (modelSashes(quote?.model_snapshot ?? null) ?? ''),
    notes: quote?.notes ?? '',
    modelId: quote?.model_id ?? '',
  })
  const [addingCustomer, setAddingCustomer] = useState(false)
  // a new quote that was saved while its values were not: trying again must not make another one
  const [madeId, setMadeId] = useState<string | undefined>()
  const { can } = useAuth()
  // saving before all of it is here would write over what the form hasn't shown yet
  const sources = [customers, models, variables, modelValues, options, units, saved]
  const loading = sources.some((s) => s.loading)
  const failed = sources.some((s) => s.failed)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  const model = (models.data ?? []).find((m) => m.id === form.modelId)
  // the typed values of this window's input variables (those of its own model, not the size)
  const typed: VarValues = {
    ...Object.fromEntries((saved.data ?? []).map((i) => [i.variable_id, { value: i.value, min: '', max: '' }])),
    ...inputs,
  }
  const frozen = quote?.model_snapshot && form.modelId === quote.model_id ? quote.model_snapshot : null
  // the same ones the quote's copy of the model holds, or will hold when it is saved
  const ofModel = frozen
    ? (variables.data ?? []).filter((v) => frozen.variables.some((x) => x.variable_id === v.id))
    : model
      ? variablesForModel(variables.data, {
          productTypeId: model.product_type_id,
          openingTypeId: model.opening_type_id,
        })
      : []
  const inputVariables = ofModel.filter((v) => v.source === 'input' && !v.size_role && v.is_active)
  /** The allowed range of the window's width or height: from the frozen copy of the quote, else the model now. */
  function sizeRange(role: 'width' | 'height'): string {
    const f = frozen?.variables.find((v) => v.size_role === role)
    if (frozen) return f ? rangeText(f.min, f.max) : ''
    const def = (variables.data ?? []).find((v) => v.size_role === role)
    const row = (modelValues.data ?? []).find((r) => r.model_id === form.modelId && r.variable_id === def?.id)
    return row ? rangeText(row.min_value, row.max_value) : ''
  }
  const modelEntries = (models.data ?? []).map((m) => ({
    id: m.id,
    name: `${m.name} - ${m.system_name}`,
    sort: 0,
    is_active: m.is_active,
  }))
  /** The number of leaves the model has now, or '' when it has none. */
  function sashesOf(modelId: string): string {
    const def = (variables.data ?? []).find((v) => v.scope === 'model' && v.code === SASH_CODE)
    return (modelValues.data ?? []).find((r) => r.model_id === modelId && r.variable_id === def?.id)?.value ?? ''
  }
  /** Picking a model fills in its name and its number of leaves, unless the person already wrote their own. */
  function pickModel(modelId: string) {
    const next = (models.data ?? []).find((m) => m.id === modelId)
    const nameIsOurs = !form.windowName.trim() || form.windowName === model?.name
    const sashesAreOurs = !form.sashes.trim() || form.sashes === sashesOf(form.modelId)
    setForm({
      ...form,
      modelId,
      windowName: next && nameIsOurs ? next.name : form.windowName,
      sashes: next && sashesAreOurs ? sashesOf(modelId) : form.sashes,
    })
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = quoteRow(form)
    if ('error' in built) return setError(built.error)
    const vals = plainValueArgs(inputVariables, typed)
    if ('error' in vals) return setError(vals.error)
    setBusy(true)
    const { data, error: err } = await saveQuote(built.row, quote?.id ?? madeId)
    if (err || !data) {
      setBusy(false)
      return setError(err?.code === 'P0001' ? 'المقاس برا حدود الموديل' : 'ما اتحفظش، جرّب تاني')
    }
    setMadeId(data.id)
    const { error: inputErr } = form.modelId ? await saveQuoteInputs(data.id, vals.args) : { error: null }
    setBusy(false)
    if (inputErr) return setError('العرض اتحفظ لكن القيم الإضافية ما اتحفظتش، جرّب تاني')
    onSaved(data.id)
  }

  return (
    <>
      <Dialog title={quote ? 'تعديل بيانات العرض' : 'عرض سعر جديد'} onClose={onClose}>
        <form className="form" onSubmit={onSubmit}>
          <label className="field">
            <span>العميل</span>
            <select value={form.customerId} onChange={set('customerId')} required autoFocus>
              <option value="">اختار العميل</option>
              {(customers.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {can('customers', 'edit') && (
            <button type="button" className="link-btn small" onClick={() => setAddingCustomer(true)}>
              + عميل جديد
            </button>
          )}
          <ChoiceSelect
            label="الموديل (اختياري)"
            value={form.modelId}
            entries={modelEntries}
            onChange={pickModel}
            empty="بدون موديل"
          />
          {model && <p className="muted small">{[model.product_type_name, model.opening_type_name].join(' · ')}</p>}
          <label className="field">
            <span>اسم الشباك</span>
            <input value={form.windowName} onChange={set('windowName')} placeholder="مثلاً: شباك جرار ضلفتين" required />
          </label>
          <div className="field-row">
            <label className="field">
              <span>العرض (سم){sizeRange('width') && ` — المسموح ${sizeRange('width')}`}</span>
              <input value={form.width} onChange={set('width')} inputMode="decimal" dir="ltr" />
            </label>
            <label className="field">
              <span>الارتفاع (سم){sizeRange('height') && ` — المسموح ${sizeRange('height')}`}</span>
              <input value={form.height} onChange={set('height')} inputMode="decimal" dir="ltr" />
            </label>
            <label className="field">
              <span>العدد</span>
              <input value={form.count} onChange={set('count')} inputMode="numeric" dir="ltr" />
            </label>
            <label className="field">
              <span>عدد الضلف (للرسمة)</span>
              <input value={form.sashes} onChange={set('sashes')} inputMode="numeric" dir="ltr" />
            </label>
          </div>
          <VariableInputs
            variables={inputVariables}
            values={typed}
            onChange={setInputs}
            options={options.data}
            units={units.data}
            mode="value"
          />
          <label className="field">
            <span>ملاحظات</span>
            <textarea value={form.notes} onChange={set('notes')} rows={2} />
          </label>
          {failed ? (
            <LoadFailed what="بيانات العرض كلها" onRetry={() => sources.forEach((s) => s.reload())} />
          ) : (
            <FormActions busy={busy || loading} error={error} onCancel={onClose} />
          )}
        </form>
      </Dialog>
      {addingCustomer && (
        <CustomerDialog
          customer={null}
          onClose={() => setAddingCustomer(false)}
          onSaved={(id) => {
            setAddingCustomer(false)
            customers.reload()
            if (id) setForm({ ...form, customerId: id })
          }}
        />
      )}
    </>
  )
}
