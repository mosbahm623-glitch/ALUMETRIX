import { useState } from 'react'
import { Plus } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import PageHead from '../../components/PageHead'
import SearchBox from '../../components/SearchBox'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { matches } from '../../lib/core/search'
import { fetchUnits } from '../../lib/lists/lists'
import { useList } from '../../lib/lists/useList'
import { copyModel, copyName, deleteModel, fetchModels, type Model } from '../../lib/models/models'
import { fetchModelVariables, fetchOptions, fetchVariables, modelSummary } from '../../lib/variables/variables'
import ComponentsDialog from './ComponentsDialog'
import ModelDialog from './ModelDialog'

/** The factory's models of windows and doors, each tied to a profile system. */
export default function Models() {
  const { can } = useAuth()
  const canEdit = can('systems', 'edit')
  const { data, loading, failed, reload } = useAsync(fetchModels)
  const types = useList('product_types')
  const units = useAsync(fetchUnits)
  const variables = useAsync(fetchVariables)
  const options = useAsync(fetchOptions)
  const values = useAsync(fetchModelVariables)
  const [type, setType] = useState('')
  const [dialog, setDialog] = useState<Model | 'new' | null>(null)
  const [parts, setParts] = useState<Model | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [copying, setCopying] = useState(false)
  const rows = (data ?? []).filter(
    (m) => (!type || m.product_type_id === type) && matches(q, [m.name, m.system_name, m.description]),
  )

  async function copy(m: Model) {
    const name = copyName(
      m.name,
      (data ?? []).map((x) => x.name),
    )
    setCopying(true)
    const { error: err } = await copyModel(m.id, name)
    setCopying(false)
    setError(err ? 'ما اتنسخش، جرّب تاني' : null)
    setCopied(err ? null : name)
    if (err) return
    values.reload()
    reload()
  }

  async function remove(m: Model) {
    if (!window.confirm(`تمسح الموديل "${m.name}"؟`)) return
    const { error: err } = await deleteModel(m.id)
    setError(
      err
        ? err.code === '23503'
          ? 'الموديل ده اتستخدم في عروض أسعار، ماينفعش يتمسح. اوقفه بدل المسح.'
          : 'ما اتمسحش، جرّب تاني'
        : null,
    )
    if (!err) reload()
  }

  return (
    <div className="page-stack">
      <PageHead
        title="الموديلات"
        note="موديلات الشبابيك والأبواب، كل موديل مربوط بنظام قطاعات."
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setDialog('new')}>
              <Plus size={18} aria-hidden="true" /> موديل جديد
            </button>
          )
        }
      />
      <div className="segmented" role="tablist" aria-label="النوع">
        <button role="tab" aria-selected={!type} className={!type ? 'on' : ''} onClick={() => setType('')}>
          الكل
        </button>
        {(types.data ?? []).map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={type === t.id}
            className={type === t.id ? 'on' : ''}
            onClick={() => setType(t.id)}
          >
            {t.name}
          </button>
        ))}
      </div>
      <SearchBox value={q} onChange={setQ} placeholder="بحث باسم الموديل أو النظام" />
      {copied && (
        <p className="msg msg-ok" role="status">
          اتعمل «{copied}» بنفس المكونات والمعادلات. غيّر اسمه من «تعديل».
        </p>
      )}
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <LoadFailed what="الموديلات" onRetry={reload} />
      ) : rows.length === 0 ? (
        <p className="empty">{q || type ? 'مفيش موديل بالبحث ده' : 'لسه مفيش موديلات'}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الموديل</th>
                <th>النوع</th>
                <th>الفتح</th>
                <th>النظام</th>
                <th>المواصفات</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id} className={m.is_active ? undefined : 'row-off'}>
                  <td>
                    <strong>{m.name}</strong>
                    {!m.is_active && <span className="chip">موقوف</span>}
                    {m.description && <div className="muted small">{m.description}</div>}
                  </td>
                  <td>{m.product_type_name}</td>
                  <td>{m.opening_type_name}</td>
                  <td>
                    <a href={`#/systems/${m.system_id}`}>{m.system_name}</a>
                  </td>
                  <td className="small">{modelSummary(values.data, m.id, variables.data, options.data, units.data)}</td>
                  <td>
                    <button className="link-btn small" onClick={() => setParts(m)}>
                      المكونات
                    </button>
                    {canEdit && (
                      <>
                        {' '}
                        <button className="link-btn small" onClick={() => setDialog(m)}>
                          تعديل
                        </button>{' '}
                        <button className="link-btn small" disabled={copying} onClick={() => void copy(m)}>
                          نسخ
                        </button>{' '}
                        <button className="link-btn small" onClick={() => void remove(m)}>
                          مسح
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {parts && <ComponentsDialog model={parts} canEdit={canEdit} onClose={() => setParts(null)} />}
      {dialog && (
        <ModelDialog
          model={dialog === 'new' ? null : dialog}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            values.reload()
            reload()
          }}
        />
      )}
    </div>
  )
}
