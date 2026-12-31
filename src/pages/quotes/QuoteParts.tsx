import { useCallback } from 'react'
import { ArrowRight, Printer } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import PageHead from '../../components/PageHead'
import { num } from '../../lib/core/format'
import { useAsync } from '../../lib/core/useAsync'
import { shapeOf } from '../../lib/quotes/drawing'
import { fetchParts, fetchQuote, printRow, quoteTitle, STATUS_LABEL } from '../../lib/quotes/quotes'
import WindowDrawing from './WindowDrawing'

/** A quote as seen by someone who doesn't see prices: the window and what it is made of, to look at and print. */
export default function QuoteParts({ id }: { id: string }) {
  const quote = useAsync(useCallback(() => fetchQuote(id), [id]))
  const parts = useAsync(useCallback(() => fetchParts(id), [id]))
  const q = quote.data
  if (quote.loading || parts.loading) return <p className="muted">بيحمّل...</p>
  if (quote.failed || !q) return <LoadFailed what="العرض ده" onRetry={quote.reload} />
  const { name, size, count } = printRow(q)

  return (
    <div className="page-stack">
      <a className="back-link" href="#/quotes">
        <ArrowRight size={16} aria-hidden="true" /> كل العروض
      </a>
      <PageHead
        title={quoteTitle(q)}
        note={[q.customer_name, STATUS_LABEL[q.status], name, size, `العدد ${count}`].filter(Boolean).join(' · ')}
        actions={
          <a className="btn btn-ghost" href={`#/quotes/${id}/print`}>
            <Printer size={16} aria-hidden="true" /> طباعة / PDF
          </a>
        }
      />
      <WindowDrawing shape={shapeOf(q)} width={q.width_cm} height={q.height_cm} />
      {parts.failed ? (
        <LoadFailed what="الخامات" onRetry={parts.reload} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الخامة</th>
                <th>الكمية للشباك الواحد</th>
              </tr>
            </thead>
            <tbody>
              {(parts.data ?? []).map((p) => (
                <tr key={p.id}>
                  <td>
                    <span dir="ltr" className="muted small">
                      {p.code}
                    </span>{' '}
                    {p.name}
                    {p.color_name && <span className="chip">{p.color_name}</span>}
                  </td>
                  <td>
                    {num(p.quantity)} {p.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
