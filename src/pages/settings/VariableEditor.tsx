import { useState, type FormEvent } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import type { ListEntry } from '../../lib/lists/lists'
import {
  deleteOption,
  emptyVariableForm,
  KIND_TITLE,
  saveOption,
  saveVariable,
  SIZE_ROLE_TITLE,
  SOURCE_TITLE,
  variableRow,
  type Variable,
  type VariableForm,
  type VariableOption,
} from '../../lib/variables/variables'
import type { SizeRole, VariableKind, VariableScope, VariableSource } from '../../lib/database.variables'

type Props = {
  scope: VariableScope
  componentTypeId: string
  variable: Variable | null
  options: VariableOption[]
  units: ListEntry[] | null
  productTypes: ListEntry[] | null
  openingTypes: ListEntry[] | null
  onClose: () => void
  onSaved: () => void
}

const KINDS = Object.keys(KIND_TITLE) as VariableKind[]

/** The choices of a "pick from a list" variable: added, stopped or removed on their own. */
function OptionsEditor({
  variableId,
  options,
  onChanged,
}: {
  variableId: string
  options: VariableOption[]
  onChanged: () => void
}) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function run(action: PromiseLike<{ error: { code?: string } | null }>) {
    const { error: err } = await action
    setError(err ? (err.code === '23503' ? 'الاختيار ده مستخدم، اوقفه بدل المسح' : 'ما اتحفظش، جرّب تاني') : null)
    if (!err) {
      setName('')
      onChanged()
    }
  }

  return (
    <fieldset className="page-stack">
      <legend>الاختيارات</legend>
      <ul className="plain-list">
        {options.map((o) => (
          <li key={o.id} className={o.is_active ? undefined : 'muted'}>
            {o.name}{' '}
            <button
              type="button"
              className="link-btn small"
              onClick={() => void run(saveOption(variableId, o.name, o.id, !o.is_active))}
            >
              {o.is_active ? 'إيقاف' : 'تشغيل'}
            </button>{' '}
            <button type="button" className="link-btn small" onClick={() => void run(deleteOption(o.id))}>
              مسح
            </button>
          </li>
        ))}
      </ul>
      <div className="toolbar">
        <input aria-label="اختيار جديد" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn btn-ghost" onClick={() => void run(saveOption(variableId, name))}>
          إضافة اختيار
        </button>
      </div>
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}

/** One variable: what it is called, the short code formulas will use, its kind, where it comes from and which products it applies to. */
export default function VariableEditor({
  scope,
  componentTypeId,
  variable,
  options,
  units,
  productTypes,
  openingTypes,
  onClose,
  onSaved,
}: Props) {
  const [form, setForm] = useState<VariableForm>(emptyVariableForm(scope, componentTypeId, variable ?? undefined))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<VariableForm>) => setForm({ ...form, ...patch })
  const model = scope === 'model'
  const input = model && form.source === 'input'

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = variableRow(form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { error: err } = await saveVariable(built.row, variable?.id)
    setBusy(false)
    if (err)
      return setError(
        err.code === '23505'
          ? 'الاسم أو الكود مستخدم قبل كده'
          : err.code === 'P0001'
            ? 'المتغير ده عليه قيم، ماينفعش تغيّر كوده أو نوعه. اوقفه وضيف واحد جديد.'
            : 'ما اتحفظش، جرّب تاني',
      )
    onSaved()
  }

  return (
    <Dialog title={variable ? 'تعديل متغير' : 'متغير جديد'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>الاسم</span>
          <input value={form.name} onChange={(e) => set({ name: e.target.value })} required autoFocus />
        </label>
        <label className="field">
          <span>الكود (إنجليزي، للمعادلات)</span>
          <input value={form.code} dir="ltr" onChange={(e) => set({ code: e.target.value })} required />
        </label>
        <div className="field-row">
          <label className="field">
            <span>النوع</span>
            <select value={form.kind} onChange={(e) => set({ kind: e.target.value as VariableKind, unitId: '' })}>
              {KINDS.filter((k) => !input || k === 'number' || k === 'choice').map((k) => (
                <option key={k} value={k}>
                  {KIND_TITLE[k]}
                </option>
              ))}
            </select>
          </label>
          {form.kind === 'number' && (
            <ChoiceSelect
              label="الوحدة"
              value={form.unitId}
              entries={units}
              empty="من غير وحدة"
              onChange={(unitId) => set({ unitId })}
            />
          )}
        </div>
        {model && (
          <>
            <label className="field">
              <span>مصدر القيمة</span>
              <select
                value={form.source}
                onChange={(e) =>
                  set({
                    source: e.target.value as VariableSource,
                    kind: e.target.value === 'input' && form.kind !== 'choice' ? 'number' : form.kind,
                    sizeRole: '',
                  })
                }
              >
                {(Object.keys(SOURCE_TITLE) as VariableSource[]).map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_TITLE[s]}
                  </option>
                ))}
              </select>
            </label>
            {input && form.kind === 'number' && (
              <label className="field">
                <span>مقاس الشباك نفسه؟</span>
                <select value={form.sizeRole} onChange={(e) => set({ sizeRole: e.target.value as SizeRole | '' })}>
                  <option value="">لا، قيمة تانية</option>
                  {(Object.keys(SIZE_ROLE_TITLE) as SizeRole[]).map((r) => (
                    <option key={r} value={r}>
                      {SIZE_ROLE_TITLE[r]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="field-row">
              <ChoiceSelect
                label="ينطبق على نوع المنتج"
                value={form.productTypeId}
                entries={productTypes}
                empty="كل الأنواع"
                onChange={(productTypeId) => set({ productTypeId })}
              />
              <ChoiceSelect
                label="ينطبق على طريقة الفتح"
                value={form.openingTypeId}
                entries={openingTypes}
                empty="كل الطرق"
                onChange={(openingTypeId) => set({ openingTypeId })}
              />
            </div>
          </>
        )}
        <label className="check">
          <input type="checkbox" checked={form.isRequired} onChange={(e) => set({ isRequired: e.target.checked })} />
          <span>مطلوب</span>
        </label>
        {variable && (
          <label className="check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
            <span>شغّال</span>
          </label>
        )}
        {variable && form.kind === 'choice' && (
          <OptionsEditor
            variableId={variable.id}
            options={options.filter((o) => o.variable_id === variable.id)}
            onChanged={onSaved}
          />
        )}
        {!variable && form.kind === 'choice' && (
          <p className="muted small">احفظ المتغير الأول وبعدها ضيف الاختيارات.</p>
        )}
        <FormActions busy={busy} error={error} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
