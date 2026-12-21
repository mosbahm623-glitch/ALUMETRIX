import { useState } from 'react'
import { Plus } from 'lucide-react'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, money } from '../../lib/core/format'
import { fetchQuotes, quoteTitle, quoteTotal, STATUS_LABEL } from '../../lib/quotes/quotes'
import QuoteDialog from './QuoteDialog'

export default function Quotes() {
  const { can } = useAuth()
  const canEdit = can('quotes', 'edit')
  const { data, loading, failed } = useAsync(fetchQuotes)
  const [adding, setAdding] = useState(false)
  const rows = data ?? []

  return (
    <div className="page-stack">
      <PageHead
        title="عروض الأسعار"
        note="بتكتب كمية كل خامة، والبرنامج بيضربها في السعر ويجمع."
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              <Plus size={18} aria-hidden="true" /> عرض جديد
            </button>
          )
        }
      />
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <p className="msg msg-error">ما قدرناش نجيب العروض، جرّب تاني</p>
      ) : rows.length === 0 ? (
        <p className="empty">لسه مفيش عروض أسعار</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>العرض</th>
                <th>العميل</th>
                <th>الشباك</th>
                <th>الإجمالي</th>
                <th>الحالة</th>
                <th>التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((q) => (
                <tr key={q.id} className="clickable" onClick={() => (window.location.hash = `#/quotes/${q.id}`)}>
                  <td>
                    <a href={`#/quotes/${q.id}`}>{quoteTitle(q)}</a>
                  </td>
                  <td>{q.customer_name}</td>
                  <td>{q.window_name}</td>
                  <td>{money(quoteTotal(q))}</td>
                  <td>
                    <span className={q.status === 'issued' ? 'chip chip-ok' : 'chip'}>{STATUS_LABEL[q.status]}</span>
                  </td>
                  <td>{dateText((q.issued_at ?? q.created_at).slice(0, 10))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {adding && (
        <QuoteDialog
          quote={null}
          onClose={() => setAdding(false)}
          onSaved={(id) => (window.location.hash = `#/quotes/${id}`)}
        />
      )}
    </div>
  )
}
