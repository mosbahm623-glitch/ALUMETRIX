import { useState, type FormEvent } from 'react'
import PageHead from '../../components/PageHead'
import { useAsync } from '../../lib/core/useAsync'
import { fetchList, LIST_TITLE, saveEntry, type ListName } from '../../lib/lists/lists'
import CompanyDetails from './CompanyDetails'
import CompanySettings from './CompanySettings'
import TaxEditor from './TaxEditor'

const LISTS = Object.keys(LIST_TITLE) as ListName[]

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
            <li key={e.id} className={e.is_active ? undefined : 'muted'}>
              {e.name}{' '}
              <button
                className="link-btn small"
                onClick={() => void saveEntry(list, { name: e.name, is_active: !e.is_active }, e.id).then(reload)}
              >
                {e.is_active ? 'إيقاف' : 'تشغيل'}
              </button>
            </li>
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
        note="القوائم دي بتتختار منها في الأنظمة والأصناف. اللي اتستخدم بيتوقف بدل ما يتمسح."
      />
      <CompanyDetails />
      <CompanySettings />
      <TaxEditor />
      {LISTS.map((l) => (
        <ListEditor key={l} list={l} />
      ))}
    </div>
  )
}
