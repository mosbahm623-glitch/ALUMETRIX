import { useState, type FormEvent } from 'react'
import {
  categoryRow,
  deleteEntry,
  LIST_TITLE,
  saveCategory,
  saveEntry,
  type ListEntry,
  type ListName,
} from '../../lib/lists/lists'
import { useList } from '../../lib/lists/useList'

type EntryForm = { name: string; prefix: string; hasBar: boolean }
type SaveResult = { error: { message: string; code?: string } | null }
const blank: EntryForm = { name: '', prefix: '', hasBar: false }

/** Saves the form of any list; an item category is saved with its code prefix. */
async function saveForm(list: ListName, form: EntryForm, id?: string): Promise<SaveResult> {
  if (list !== 'item_categories') return saveEntry(list, { name: form.name }, id)
  const built = categoryRow(form)
  return built.row ? saveCategory(built.row, id) : { error: { message: built.error, code: 'form' } }
}

const saveErrorText = (err: NonNullable<SaveResult['error']>) =>
  err.code === 'form'
    ? err.message
    : err.code === '23505'
      ? 'الاسم أو البادئة مستخدمين قبل كده'
      : 'ما اتحفظش، راجع الاسم وجرّب تاني'

type InputsProps = { list: ListName; label: string; form: EntryForm; onChange: (form: EntryForm) => void }

function EntryInputs({ list, label, form, onChange }: InputsProps) {
  return (
    <>
      <input aria-label={label} value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} />
      {list === 'item_categories' && (
        <>
          <input
            aria-label={`بادئة الكود: ${label}`}
            placeholder="بادئة الكود، مثلاً P"
            value={form.prefix}
            onChange={(e) => onChange({ ...form, prefix: e.target.value })}
            maxLength={4}
            dir="ltr"
          />
          <label className="check small">
            <input
              type="checkbox"
              checked={form.hasBar}
              onChange={(e) => onChange({ ...form, hasBar: e.target.checked })}
            />
            <span>أصنافه أعواد (ليها طول ووزن متر)</span>
          </label>
        </>
      )}
    </>
  )
}

function ListRow({ list, entry, onChanged }: { list: ListName; entry: ListEntry; onChanged: () => void }) {
  const [form, setForm] = useState<EntryForm | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(action: PromiseLike<SaveResult>, used: string) {
    const { error: err } = await action
    setError(err ? (err.code === '23503' ? used : saveErrorText(err)) : null)
    if (!err) {
      setForm(null)
      onChanged()
    }
  }

  return (
    <li className={entry.is_active ? undefined : 'muted'}>
      {form === null ? (
        <>
          {entry.name}
          {list === 'item_categories' && (
            <span className="chip" dir={entry.code_prefix ? 'ltr' : undefined}>
              {entry.code_prefix ?? 'من غير بادئة'}
            </span>
          )}{' '}
          <button
            className="link-btn small"
            onClick={() =>
              setForm({ name: entry.name, prefix: entry.code_prefix ?? '', hasBar: entry.has_bar ?? false })
            }
          >
            تعديل
          </button>{' '}
          <button
            className="link-btn small"
            onClick={() => void run(saveEntry(list, { name: entry.name, is_active: !entry.is_active }, entry.id), '')}
          >
            {entry.is_active ? 'إيقاف' : 'تشغيل'}
          </button>{' '}
          <button
            className="link-btn small"
            onClick={() => {
              if (window.confirm(`تمسح "${entry.name}"؟`))
                void run(deleteEntry(list, entry.id), 'ده مستخدم في بيانات موجودة، ماينفعش يتمسح. اوقفه بدل المسح.')
            }}
          >
            مسح
          </button>
        </>
      ) : (
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault()
            void run(saveForm(list, form, entry.id), '')
          }}
        >
          <EntryInputs list={list} label={`اسم ${entry.name}`} form={form} onChange={setForm} />
          <button className="btn btn-ghost" type="submit">
            حفظ
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => setForm(null)}>
            إلغاء
          </button>
        </form>
      )}
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

/** One simple list: add, rename, stop, delete; an item category also has the prefix of its item codes. */
export default function ListEditor({ list }: { list: ListName }) {
  const { data, loading, reload } = useList(list)
  const [form, setForm] = useState(blank)
  const [error, setError] = useState<string | null>(null)

  async function add(e: FormEvent) {
    e.preventDefault()
    const { error: err } = await saveForm(list, form)
    if (err) return setError(saveErrorText(err))
    setError(null)
    setForm(blank)
    reload()
  }

  return (
    <section className="page-stack">
      <h2>{LIST_TITLE[list]}</h2>
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : (
        <ul className="plain-list">
          {(data ?? []).map((e) => (
            <ListRow key={e.id} list={list} entry={e} onChanged={reload} />
          ))}
        </ul>
      )}
      <form className="toolbar" onSubmit={add}>
        <EntryInputs list={list} label={`إضافة إلى ${LIST_TITLE[list]}`} form={form} onChange={setForm} />
        <button className="btn btn-ghost" type="submit">
          إضافة
        </button>
      </form>
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
