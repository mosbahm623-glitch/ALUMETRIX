import { useState } from 'react'
import { Plus } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { MODULES, PRICES_LABEL, ROLE_LABEL } from '../../lib/users/permissions'
import { fetchAccounts, type Account } from '../../lib/users/users'
import AccountDialog from './AccountDialog'
import DeleteAccountDialog from './DeleteAccountDialog'
import NewAccountDialog from './NewAccountDialog'
import ResetPasswordDialog from './ResetPasswordDialog'

const LEVEL_LABEL = { view: 'عرض', edit: 'تعديل' } as const

/** What pages the person may open, in words. Admin and owner open everything. */
function rightsText(a: Account) {
  if (a.role !== 'user') return 'كل الصفحات'
  const parts = MODULES.flatMap((m) => {
    const r = a.rights.find((x) => x.module === m.id)
    return r ? [`${m.label} (${LEVEL_LABEL[r.level]})`] : []
  })
  if (parts.length === 0) return 'ولا صفحة'
  return `${parts.join('، ')} · ${a.sees_prices ? PRICES_LABEL.with : PRICES_LABEL.without}`
}

export default function Users() {
  const { profile, isAdmin } = useAuth()
  const { data, loading, failed, reload } = useAsync(fetchAccounts)
  const [editing, setEditing] = useState<Account | null>(null)
  const [adding, setAdding] = useState(false)
  const [resetting, setResetting] = useState<Account | null>(null)
  const [deleting, setDeleting] = useState<Account | null>(null)
  const done = () => {
    setEditing(null)
    setAdding(false)
    setResetting(null)
    setDeleting(null)
    reload()
  }
  // an owner doesn't manage admins, and nobody changes their own role here
  const canManage = (a: Account) => a.id !== profile?.id && (isAdmin || a.role !== 'admin')

  return (
    <div className="page-stack">
      <PageHead
        title="المستخدمين"
        note="الحساب الجديد بيدخل بكلمة سر مؤقتة، وأول ما يدخل بيختار كلمة سر خاصة بيه."
        actions={
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden="true" /> حساب جديد
          </button>
        }
      />
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <LoadFailed what="المستخدمين" onRetry={reload} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>الدور</th>
                <th>الصفحات</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((a) => (
                // the name is a button for the keyboard; its press reaches the row
                <tr
                  key={a.id}
                  className={`${canManage(a) ? 'clickable' : ''} ${a.is_active ? '' : 'row-off'}`}
                  onClick={canManage(a) ? () => setEditing(a) : undefined}
                >
                  <td>
                    {canManage(a) ? <button className="link-btn">{a.full_name ?? '—'}</button> : (a.full_name ?? '—')}
                    {a.id === profile?.id && <span className="chip">إنت</span>}
                  </td>
                  <td>{ROLE_LABEL[a.role]}</td>
                  <td>{rightsText(a)}</td>
                  <td>{a.is_active ? 'شغّال' : 'موقوف'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && !resetting && !deleting && (
        <AccountDialog
          account={editing}
          onClose={() => setEditing(null)}
          onSaved={done}
          onReset={() => setResetting(editing)}
          onDelete={() => setDeleting(editing)}
        />
      )}
      {resetting && <ResetPasswordDialog account={resetting} onClose={() => setResetting(null)} onDone={done} />}
      {deleting && <DeleteAccountDialog account={deleting} onClose={() => setDeleting(null)} onDone={done} />}
      {adding && <NewAccountDialog onClose={() => setAdding(false)} onSaved={done} />}
    </div>
  )
}
