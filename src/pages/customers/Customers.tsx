import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import PageHead from '../../components/PageHead'
import SearchBox from '../../components/SearchBox'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { matches } from '../../lib/core/search'
import { fetchCustomers, type Customer } from '../../lib/customers/customers'
import CustomerDialog from './CustomerDialog'

export default function Customers() {
  const { can } = useAuth()
  const canEdit = can('customers', 'edit')
  const { data, loading, failed, reload } = useAsync(fetchCustomers)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Customer | 'new' | null>(null)

  const rows = useMemo(() => (data ?? []).filter((c) => matches(q, [c.name, c.phone])), [data, q])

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
      <SearchBox value={q} onChange={setQ} placeholder="بحث بالاسم أو التليفون" />
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <LoadFailed what="العملاء" onRetry={reload} />
      ) : rows.length === 0 ? (
        <p className="empty">{q ? 'مفيش عميل بالاسم أو التليفون ده' : 'لسه مفيش عملاء'}</p>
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
                // the name is a button for the keyboard; its press reaches the row
                <tr
                  key={c.id}
                  className={canEdit ? 'clickable' : undefined}
                  onClick={canEdit ? () => setEditing(c) : undefined}
                >
                  <td>{canEdit ? <button className="link-btn">{c.name}</button> : c.name}</td>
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
