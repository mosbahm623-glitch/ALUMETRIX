import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { fetchCustomers, type Customer } from '../../lib/customers/customers'
import CustomerDialog from './CustomerDialog'

export default function Customers() {
  const { can } = useAuth()
  const canEdit = can('customers', 'edit')
  const { data, loading, failed, reload } = useAsync(fetchCustomers)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Customer | 'new' | null>(null)

  const rows = useMemo(() => {
    const t = q.trim()
    return (data ?? []).filter((c) => !t || c.name.includes(t) || (c.phone ?? '').includes(t))
  }, [data, q])

  return (
    <div className="page-stack">
      <PageHead
        title="العملاء"
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus size={18} aria-hidden="true" /> عميل جديد
            </button>
          )
        }
      />
      <label className="search">
        <Search size={18} aria-hidden="true" />
        <input type="search" placeholder="بحث بالاسم أو التليفون" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <p className="msg msg-error">ما قدرناش نجيب العملاء، جرّب تاني</p>
      ) : rows.length === 0 ? (
        <p className="empty">{q ? 'مفيش عميل بالاسم ده' : 'لسه مفيش عملاء'}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>التليفون</th>
                <th>العنوان</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr
                  key={c.id}
                  className={canEdit ? 'clickable' : undefined}
                  onClick={canEdit ? () => setEditing(c) : undefined}
                >
                  <td>{c.name}</td>
                  <td dir="ltr" className="cell-start">
                    {c.phone}
                  </td>
                  <td>{c.address}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <CustomerDialog
          customer={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
    </div>
  )
}
