import { useCallback } from 'react'
import { ArrowRight, Printer } from 'lucide-react'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, num } from '../../lib/core/format'
import { fetchCustomer } from '../../lib/customers/customers'
import { fetchCompanyInfo } from '../../lib/settings/settings'
import { fetchQuote, fetchTaxLines, printRow, quoteTitle, quoteTotal } from '../../lib/quotes/quotes'
import '../../styles/print.css'

/**
 * The quote as the customer receives it (A4, print or save as PDF): company, customer, the work with size, count, unit
 * price and total, then the total before tax, each tax, the final total, notes, terms and signatures. It reads only
 * the quote's own figures: no material, cost, waste or margin is on it.
 */
export default function QuotePrint({ id }: { id: string }) {
  const { profile } = useAuth()
  const quote = useAsync(useCallback(() => fetchQuote(id), [id]))
  const taxes = useAsync(useCallback(() => fetchTaxLines(id), [id]))
  const q = quote.data
  const customer = useAsync(
    useCallback(() => (q ? fetchCustomer(q.customer_id) : Promise.resolve({ data: null, error: null })), [q]),
  )
  const company = useAsync(fetchCompanyInfo)

  if (quote.loading) return <p className="muted">بيحمّل...</p>
  if (quote.failed || !q) return <p className="msg msg-error">ما قدرناش نجيب العرض ده</p>
  const row = printRow(q)
  const c = customer.data
  const info = company.data
  const when = dateText((q.issued_at ?? q.created_at).slice(0, 10))
  const mode = q.price_display

  return (
    <div className="page-stack">
      <a className="back-link" href={`#/quotes/${id}`}>
        <ArrowRight size={16} aria-hidden="true" /> رجوع للعرض
      </a>
      <div className="print-actions">
        <button className="btn btn-primary" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> طباعة / حفظ PDF
        </button>
      </div>
      <article className="sheet" aria-label="عرض السعر">
        <header className="sheet-band">
          <div>
            <h1>{profile?.company ?? ''}</h1>
            <div className="sheet-sub">عرض سعر</div>
          </div>
          <div className="sheet-number">
            <span className="sheet-label">رقم العرض</span>
            <strong>{quoteTitle(q)}</strong>
          </div>
        </header>

        <section className="sheet-grid">
          <div className="sheet-box">
            <h2>بيانات الشركة</h2>
            <div>{profile?.company ?? ''}</div>
            {info?.company_address && <div>{info.company_address}</div>}
            {info?.company_phone && <div dir="ltr">{info.company_phone}</div>}
            {info?.tax_number && <div>الرقم الضريبي: {info.tax_number}</div>}
          </div>
          <div className="sheet-box">
            <h2>بيانات العميل</h2>
            <strong>{q.customer_name}</strong>
            {c?.phone && <div dir="ltr">{c.phone}</div>}
            {c?.address && <div>{c.address}</div>}
          </div>
          <div className="sheet-box">
            <h2>بيانات العرض</h2>
            <div>التاريخ: {when}</div>
            <div>الأعمال: {q.window_name}</div>
            {q.status === 'draft' ? <span className="sheet-draft">مسودة غير معتمدة</span> : <div>الحالة: معتمد</div>}
          </div>
        </section>

        <table className="sheet-items">
          <thead>
            <tr>
              <th>م</th>
              <th>البند</th>
              <th>المقاس</th>
              <th className="num">العدد</th>
              <th className="num">سعر الوحدة</th>
              <th className="num">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>{row.name}</td>
              <td>{row.size}</td>
              <td className="num">{row.count}</td>
              <td className="num">{num(row.unit)}</td>
              <td className="num">{num(row.total)}</td>
            </tr>
          </tbody>
        </table>

        <table className="sheet-totals">
          <tbody>
            {mode !== 'gross' && (
              <tr>
                <td>{mode === 'net_only' ? 'إجمالي الأعمال (غير شامل الضريبة)' : 'إجمالي الأعمال قبل الضريبة'}</td>
                <td>{num(q.net_total)}</td>
              </tr>
            )}
            {mode === 'net_plus_tax' &&
              (taxes.data ?? []).map((t) => (
                <tr key={t.name} className="tax">
                  <td>
                    {t.name} ({num(t.rate)}%)
                  </td>
                  <td>{num(t.amount)}</td>
                </tr>
              ))}
            {mode !== 'net_only' && (
              <tr className="grand">
                <td>{mode === 'gross' ? 'الإجمالي (شامل الضريبة)' : 'الإجمالي النهائي'}</td>
                <td>{num(quoteTotal(q))}</td>
              </tr>
            )}
          </tbody>
        </table>
        {mode === 'net_only' && <div className="sheet-label">الأسعار غير شاملة الضريبة.</div>}

        {(q.notes || info?.quote_terms) && (
          <section className="sheet-grid two">
            {q.notes && (
              <div className="sheet-box">
                <h2>ملاحظات</h2>
                <div className="sheet-text">{q.notes}</div>
              </div>
            )}
            {info?.quote_terms && (
              <div className="sheet-box">
                <h2>الشروط والأحكام</h2>
                <div className="sheet-text">{info.quote_terms}</div>
              </div>
            )}
          </section>
        )}

        <div className="sheet-sign">
          <div>
            <div className="sheet-label">عن الشركة</div>
            <div className="space" />
            <div className="line">{profile?.company ?? 'الشركة'}</div>
          </div>
          <div>
            <div className="sheet-label">الموافقة والتوقيع</div>
            <div className="space" />
            <div className="line">توقيع العميل</div>
          </div>
        </div>
        <footer className="sheet-foot">
          {quoteTitle(q)} · {when}
        </footer>
      </article>
    </div>
  )
}
