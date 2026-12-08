import { useCallback, useState } from 'react'
import { ArrowRight, Copy, Lock, Pencil } from 'lucide-react'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, num } from '../../lib/core/format'
import { UNIT_LABEL } from '../../lib/materials/materials'
import { fetchLines, fetchQuote, newVersion, quoteTitle, STATUS_LABEL, type Line } from '../../lib/quotes/quotes'
import AddLine from './AddLine'
import IssueDialog from './IssueDialog'
import LineDialog from './LineDialog'
import QuoteDialog from './QuoteDialog'

/** One quote: the window, the lines (material × quantity × price) and the total. */
export default function QuoteView({ id }: { id: string }) {
  const { can } = useAuth()
  const loadQuote = useCallback(() => fetchQuote(id), [id])
  const loadLines = useCallback(() => fetchLines(id), [id])
  const quote = useAsync(loadQuote)
  const lines = useAsync(loadLines)
  const [editingHead, setEditingHead] = useState(false)
  const [editingLine, setEditingLine] = useState<Line | null>(null)
  const [issuing, setIssuing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const q = quote.data
  const draft = q?.status === 'draft'
  const canEdit = can('quotes', 'edit') && draft
  const reload = () => {
    quote.reload()
    lines.reload()
  }

  async function makeVersion() {
    setError(null)
    const { data, error: err } = await newVersion(id)
    if (err || !data) return setError('فيه نسخة مسودة من العرض ده بالفعل، أو حصلت مشكلة. افتح قايمة العروض.')
    window.location.hash = `#/quotes/${data}`
  }

  if (quote.loading) return <p className="muted">بيحمّل...</p>
  if (quote.failed || !q) return <p className="msg msg-error">ما قدرناش نجيب العرض ده</p>

  const size = [q.width_cm, q.height_cm].every((n) => n !== null) ? `${num(q.width_cm!)} × ${num(q.height_cm!)} سم` : ''
  const changed = q.total !== q.list_total

  return (
    <div className="page-stack">
      <a className="back-link" href="#/quotes">
        <ArrowRight size={16} aria-hidden="true" /> كل العروض
      </a>
      <PageHead
        title={quoteTitle(q)}
        note={`${q.customer_name} · ${STATUS_LABEL[q.status]}${q.issued_at ? ` يوم ${dateText(q.issued_at.slice(0, 10))}` : ''}`}
        actions={
          <>
            {canEdit && (
              <button className="btn btn-ghost" onClick={() => setEditingHead(true)}>
                <Pencil size={16} aria-hidden="true" /> تعديل البيانات
              </button>
            )}
            {canEdit && (
              <button className="btn btn-primary" onClick={() => setIssuing(true)} disabled={q.lines === 0}>
                <Lock size={16} aria-hidden="true" /> اعتماد العرض
              </button>
            )}
            {!draft && can('quotes', 'edit') && (
              <button className="btn btn-primary" onClick={() => void makeVersion()}>
                <Copy size={16} aria-hidden="true" /> نسخة جديدة للتعديل
              </button>
            )}
          </>
        }
      />
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
      <div className="quote-head">
        <div>
          <div className="muted small">الشباك</div>
          <strong>{q.window_name}</strong>
        </div>
        {size && (
          <div>
            <div className="muted small">المقاس</div>
            <strong>{size}</strong>
          </div>
        )}
        <div>
          <div className="muted small">العدد</div>
          <strong>{q.window_count}</strong>
        </div>
        {q.notes && (
          <div>
            <div className="muted small">ملاحظات</div>
            <span>{q.notes}</span>
          </div>
        )}
      </div>
      {!draft && <p className="muted small">العرض ده معتمد ومقفول. لو محتاج تغيير، اعمل نسخة جديدة.</p>}

      {canEdit && <AddLine quoteId={id} onAdded={reload} />}

      {lines.loading ? (
        <p className="muted">بيحمّل...</p>
      ) : lines.failed ? (
        <p className="msg msg-error">ما قدرناش نجيب الخامات، جرّب تاني</p>
      ) : (lines.data ?? []).length === 0 ? (
        <p className="empty">لسه مفيش خامات في العرض. اختار خامة واكتب الكمية.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الخامة</th>
                <th>الكمية</th>
                <th>السعر</th>
                <th>القيمة</th>
                {canEdit && <th />}
              </tr>
            </thead>
            <tbody>
              {(lines.data ?? []).map((l) => (
                <tr key={l.id}>
                  <td>
                    <span dir="ltr" className="muted small">
                      {l.code}
                    </span>{' '}
                    {l.name}
                  </td>
                  <td>
                    {num(l.quantity)} {UNIT_LABEL[l.unit]}
                  </td>
                  <td>
                    {num(l.price)}
                    {l.price !== l.list_price && (
                      <div className="price-change">
                        <s>{num(l.list_price)}</s> {l.price_reason}
                        {l.price_changed_by_name && ` · ${l.price_changed_by_name}`}
                      </div>
                    )}
                  </td>
                  <td>{num(l.amount)}</td>
                  {canEdit && (
                    <td className="row-actions">
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditingLine(l)}>
                        تعديل
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={3}>الإجمالي</th>
                <th colSpan={canEdit ? 2 : 1}>
                  {num(q.total)}
                  {changed && <div className="price-change">بأسعار القايمة: {num(q.list_total)}</div>}
                </th>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {editingHead && (
        <QuoteDialog
          quote={q}
          onClose={() => setEditingHead(false)}
          onSaved={() => {
            setEditingHead(false)
            reload()
          }}
        />
      )}
      {editingLine && (
        <LineDialog
          line={editingLine}
          onClose={() => setEditingLine(null)}
          onSaved={() => {
            setEditingLine(null)
            reload()
          }}
        />
      )}
      {issuing && (
        <IssueDialog
          quote={q}
          onClose={() => setIssuing(false)}
          onIssued={() => {
            setIssuing(false)
            reload()
          }}
        />
      )}
    </div>
  )
}
