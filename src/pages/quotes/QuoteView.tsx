import { useCallback, useState } from 'react'
import { ArrowRight, Copy, Link2, Lock, Pencil, Printer, Trash2 } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, money, num } from '../../lib/core/format'
import {
  deleteQuote,
  fetchLines,
  fetchQuote,
  fetchTaxLines,
  lineValue,
  METHOD_LABEL,
  quoteTitle,
  quoteTotal,
  PRICING_LABEL,
  STATUS_LABEL,
  type Line,
} from '../../lib/quotes/quotes'
import { fetchQuoteInputs } from '../../lib/variables/variables'
import { missingParts } from '../../lib/quotes/choices'
import { shapeOf } from '../../lib/quotes/drawing'
import AddLine from './AddLine'
import FillButton from './FillButton'
import ModelSpec from './ModelSpec'
import IssueDialog from './IssueDialog'
import LineDialog from './LineDialog'
import QuoteDialog from './QuoteDialog'
import ShareDialog from './ShareDialog'
import VersionDialog from './VersionDialog'
import WindowDrawing from './WindowDrawing'

/** One quote: the window, the lines (material × quantity × price) and the total. */
export default function QuoteView({ id }: { id: string }) {
  const { can, isStaff } = useAuth()
  const loadQuote = useCallback(() => fetchQuote(id), [id])
  const loadLines = useCallback(() => fetchLines(id), [id])
  const loadTaxes = useCallback(() => fetchTaxLines(id), [id])
  const quote = useAsync(loadQuote)
  const taxes = useAsync(loadTaxes)
  const lines = useAsync(loadLines)
  const inputs = useAsync(useCallback(() => fetchQuoteInputs(id), [id]))
  const [editingHead, setEditingHead] = useState(false)
  const [editingLine, setEditingLine] = useState<Line | null>(null)
  const [issuing, setIssuing] = useState(false)
  const [versioning, setVersioning] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)
  const q = quote.data
  const draft = q?.status === 'draft'
  const canEdit = can('quotes', 'edit') && draft
  const reload = () => {
    quote.reload()
    lines.reload()
    taxes.reload()
    inputs.reload()
  }

  async function remove(title: string) {
    if (!window.confirm(`تمسح ${title} بكل خاماته؟ المسح نهائي.`)) return
    const { error } = await deleteQuote(id)
    if (error) return setDeleteFailed(true)
    window.location.hash = '#/quotes'
  }

  if (quote.loading) return <p className="muted">بيحمّل...</p>
  if (quote.failed || !q) return <LoadFailed what="العرض ده" onRetry={reload} />

  const size = [q.width_cm, q.height_cm].every((n) => n !== null) ? `${num(q.width_cm!)} × ${num(q.height_cm!)} سم` : ''
  const changed = q.total !== q.list_total
  const taxLines = taxes.data ?? []
  const mode = q.price_display
  const outOfDate = (lines.data ?? []).some((l) => l.out_of_date)
  // null until everything needed to know it is here: the quote can't be issued before that
  const gaps = !q.model_snapshot
    ? []
    : lines.data && inputs.data
      ? missingParts(q.model_snapshot, inputs.data, lines.data)
      : null

  return (
    <div className="page-stack">
      <a className="back-link" href="#/quotes">
        <ArrowRight size={16} aria-hidden="true" /> كل العروض
      </a>
      <PageHead
        title={quoteTitle(q)}
        note={`${q.customer_name} · ${STATUS_LABEL[q.status]}${q.issued_at ? ` يوم ${dateText(q.issued_at.slice(0, 10))}` : ''}${q.pricing ? ` · ${PRICING_LABEL[q.pricing]}` : ''}`}
        actions={
          <>
            <a className="btn btn-ghost" href={`#/quotes/${id}/print`}>
              <Printer size={16} aria-hidden="true" /> طباعة / PDF
            </a>
            {!draft && isStaff && (
              <button className="btn btn-ghost" onClick={() => setSharing(true)}>
                <Link2 size={16} aria-hidden="true" /> رابط للعميل
              </button>
            )}
            {canEdit && (
              <button className="btn btn-ghost" onClick={() => setEditingHead(true)}>
                <Pencil size={16} aria-hidden="true" /> تعديل البيانات
              </button>
            )}
            {canEdit && (
              <button className="btn btn-ghost btn-danger" onClick={() => void remove(quoteTitle(q))}>
                <Trash2 size={16} aria-hidden="true" /> مسح المسودة
              </button>
            )}
            {canEdit && (
              <button
                className="btn btn-primary"
                onClick={() => setIssuing(true)}
                disabled={q.lines === 0 || gaps === null}
              >
                <Lock size={16} aria-hidden="true" /> اعتماد العرض
              </button>
            )}
            {!draft && can('quotes', 'edit') && (
              <button className="btn btn-primary" onClick={() => setVersioning(true)}>
                <Copy size={16} aria-hidden="true" /> نسخة جديدة للتعديل
              </button>
            )}
          </>
        }
      />
      {deleteFailed && (
        <p className="msg msg-error" role="alert">
          ما اتمسحش، جرّب تاني
        </p>
      )}
      <div className="quote-head">
        <div>
          <div className="muted small">الشباك</div>
          <strong>{q.window_name}</strong>
        </div>
        {q.model_name && (
          <div>
            <div className="muted small">الموديل</div>
            <strong>{q.model_name}</strong>
          </div>
        )}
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
      <WindowDrawing shape={shapeOf(q)} width={q.width_cm} height={q.height_cm} />
      {q.model_snapshot && (
        <ModelSpec
          quoteId={id}
          snapshot={q.model_snapshot}
          inputs={inputs.data}
          canRefresh={draft && canEdit}
          onRefreshed={reload}
        />
      )}
      {!draft && <p className="muted small">العرض ده معتمد ومقفول. لو محتاج تغيير، اعمل نسخة جديدة.</p>}

      {canEdit && q.model_snapshot && lines.data && inputs.data && gaps && (
        <FillButton
          quote={{ ...q, model_snapshot: q.model_snapshot }}
          inputs={inputs.data}
          lines={lines.data}
          outOfDate={outOfDate}
          gaps={gaps}
          taxRate={taxLines.reduce((sum, t) => sum + t.rate, 0)}
          onEdit={() => setEditingHead(true)}
          onChanged={reload}
        />
      )}
      {canEdit && <AddLine quoteId={id} onAdded={reload} />}

      {lines.loading ? (
        <p className="muted">بيحمّل...</p>
      ) : lines.failed ? (
        <LoadFailed what="الخامات" onRetry={lines.reload} />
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
                    {l.color_name && <span className="chip">{l.color_name}</span>}
                    {l.supplier_name && (
                      <div className="muted small">
                        {l.supplier_name} · {METHOD_LABEL[l.supplier_method]}
                      </div>
                    )}
                    {l.price_changed && canEdit && (
                      <div className="price-change">سعر القايمة اتغيّر: امسح السطر وضيفه تاني لو عايزه</div>
                    )}
                  </td>
                  <td>
                    {num(l.quantity)} {l.unit}
                  </td>
                  <td>
                    {money(l.price)}
                    {l.price_includes_tax && <span className="muted small"> (شامل ضريبة)</span>}
                    {l.price !== l.list_price && (
                      <div className="price-change">
                        <s>{money(l.list_price)}</s> {l.price_reason}
                        {l.price_changed_by_name && ` · ${l.price_changed_by_name}`}
                      </div>
                    )}
                  </td>
                  <td>{money(lineValue(q, l, taxLines))}</td>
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
              {q.window_count > 1 && (
                <tr>
                  <th colSpan={canEdit ? 5 : 4}>
                    الأصناف اللي فوق لشباك واحد، والإجمالي لـ {q.window_count} شبابيك متطابقة
                  </th>
                </tr>
              )}
              {mode !== 'gross' && (
                <tr>
                  <th colSpan={3}>
                    {mode === 'net_only' ? 'الإجمالي (الأسعار غير شاملة الضريبة)' : 'الإجمالي قبل الضريبة'}
                  </th>
                  <th colSpan={canEdit ? 2 : 1}>
                    {money(q.net_total)}
                    {changed && <div className="price-change">بأسعار القايمة: {money(q.list_total)}</div>}
                  </th>
                </tr>
              )}
              {mode === 'net_plus_tax' &&
                taxLines.map((t) => (
                  <tr key={t.name}>
                    <th colSpan={3}>
                      {t.name} ({num(t.rate)}%)
                    </th>
                    <th colSpan={canEdit ? 2 : 1}>{money(t.amount)}</th>
                  </tr>
                ))}
              {mode !== 'net_only' && (
                <tr>
                  <th colSpan={3}>{mode === 'gross' ? 'الإجمالي (شامل الضريبة)' : 'الإجمالي شامل الضريبة'}</th>
                  <th colSpan={canEdit ? 2 : 1}>{money(quoteTotal(q))}</th>
                </tr>
              )}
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
      {versioning && (
        <VersionDialog
          quote={q}
          onClose={() => setVersioning(false)}
          onMade={(newId) => {
            window.location.hash = `#/quotes/${newId}`
          }}
        />
      )}
      {sharing && <ShareDialog quote={q} onClose={() => setSharing(false)} />}
      {issuing && gaps && (
        <IssueDialog
          quote={q}
          outOfDate={outOfDate}
          missing={gaps}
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
