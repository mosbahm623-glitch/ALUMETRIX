import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import PageHead from '../../components/PageHead'
import SearchBox from '../../components/SearchBox'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, money } from '../../lib/core/format'
import { matches } from '../../lib/core/search'
import { fetchQuotes, quoteTitle, quoteTotal, STATUS_LABEL, type Status } from '../../lib/quotes/quotes'
import QuoteDialog from './QuoteDialog'

export default function Quotes() {
  const { can, seesPrices } = useAuth()
  const canEdit = can('quotes', 'edit')
  const { data, loading, failed, reload } = useAsync(fetchQuotes)
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<Status | ''>('')
  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (x) => (!status || x.status === status) && matches(q, [quoteTitle(x), x.customer_name, x.window_name]),
      ),
    [data, status, q],
  )

  return (
    <div className="page-stack">
      <PageHead
        title="عروض الأسعار"
        note={seesPrices ? 'بتكتب كمية كل خامة، والبرنامج بيضربها في السعر ويجمع.' : 'افتح العرض عشان تشوف خاماته.'}
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              <Plus size={18} aria-hidden="true" /> عرض جديد
            </button>
          )
        }
      />
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="بحث برقم العرض أو العميل أو الشباك" />
        <select aria-label="الحالة" value={status} onChange={(e) => setStatus(e.target.value as Status | '')}>
          <option value="">كل الحالات</option>
          {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <LoadFailed what="العروض" onRetry={reload} />
      ) : rows.length === 0 ? (
        <p className="empty">{q || status ? 'مفيش عرض بالبحث ده' : 'لسه مفيش عروض أسعار'}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>العرض</th>
                <th>العميل</th>
                <th>الشباك</th>
                {seesPrices && <th>الإجمالي</th>}
                <th>الحالة</th>
                <th>التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id} className="clickable" onClick={() => (window.location.hash = `#/quotes/${x.id}`)}>
                  <td>
                    <a href={`#/quotes/${x.id}`}>{quoteTitle(x)}</a>
                  </td>
                  <td>{x.customer_name}</td>
                  <td>{x.window_name}</td>
                  {seesPrices && <td>{money(quoteTotal(x))}</td>}
                  <td>
                    <span className={x.status === 'issued' ? 'chip chip-ok' : 'chip'}>{STATUS_LABEL[x.status]}</span>
                  </td>
                  <td>{dateText((x.issued_at ?? x.created_at).slice(0, 10))}</td>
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
