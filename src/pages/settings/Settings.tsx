import { useState, type FormEvent } from 'react'
import PageHead from '../../components/PageHead'
import { useAsync } from '../../lib/core/useAsync'
import { deleteEntry, fetchList, LIST_TITLE, saveEntry, type ListEntry, type ListName } from '../../lib/lists/lists'
import Variables from './Variables'
import CompanyDetails from './CompanyDetails'
import CompanySettings from './CompanySettings'
import ShareSettings from './ShareSettings'
import TaxEditor from './TaxEditor'

const LISTS = Object.keys(LIST_TITLE) as ListName[]

function ListRow({ list, entry, onChanged }: { list: ListName; entry: ListEntry; onChanged: () => void }) {
  const [name, setName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(action: PromiseLike<{ error: { message: string; code?: string } | null }>, used: string) {
    const { error: err } = await action
    setError(err ? (err.code === '23503' ? used : 'ما اتحفظش، جرّب تاني') : null)
    if (!err) {
      setName(null)
      onChanged()
    }
  }

  return (
    <li className={entry.is_active ? undefined : 'muted'}>
      {name === null ? (
        <>
          {entry.name}{' '}
          <button className="link-btn small" onClick={() => setName(entry.name)}>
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
            void run(saveEntry(list, { name }, entry.id), '')
          }}
        >
          <input aria-label={`اسم ${entry.name}`} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-ghost" type="submit">
            حفظ
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => setName(null)}>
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

function ListEditor({ list }: { list: ListName }) {
  const { data, loading, reload } = useAsync(() => fetchList(list))
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function add(e: FormEvent) {
    e.preventDefault()
    const { error: err } = await saveEntry(list, { name })
    if (err) return setError('اكتب اسم مش مستخدم قبل كده')
    setError(null)
    setName('')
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
        <input aria-label={`إضافة إلى ${LIST_TITLE[list]}`} value={name} onChange={(e) => setName(e.target.value)} />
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

/** The simple lists a factory edits: material types, item categories and units. */
export default function Settings() {
  return (
    <div className="page-stack">
      <PageHead
        title="الإعدادات"
        note="القوائم دي بتتختار منها في الأنظمة والأصناف والموديلات. تضيف وتعدّل وتمسح براحتك، واللي اتستخدم بيتوقف بدل ما يتمسح."
      />
      <CompanyDetails />
      <CompanySettings />
      <ShareSettings />
      <TaxEditor />
      <Variables />
      {LISTS.map((l) => (
        <ListEditor key={l} list={l} />
      ))}
    </div>
  )
}
