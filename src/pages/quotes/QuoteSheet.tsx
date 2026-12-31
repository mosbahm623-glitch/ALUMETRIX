import type { ReactNode, Ref } from 'react'
import { dateText, money, num } from '../../lib/core/format'
import type { CompanyInfo } from '../../lib/settings/settings'
import { printRow, quoteTitle, quoteTotal, type SheetQuote, type TaxLine } from '../../lib/quotes/quotes'
import type { QuoteShape } from '../../lib/database.shares'
import WindowDrawing from './WindowDrawing'
import '../../styles/print.css'

/** The mark of the sheet: a window frame with a sash, drawn here so no picture file is needed. */
function WindowMark() {
  return (
    <svg className="sheet-mark" viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
      <rect x="6" y="6" width="36" height="36" rx="3" fill="none" stroke="#0b1f33" strokeWidth="3" />
      <path d="M24 6v36M6 24h36" stroke="#0b1f33" strokeWidth="3" />
    </svg>
  )
}

/** Everything the sheet shows, whoever opens it: the signed-in factory (print) or the customer (link). */
export type SheetData = {
  company: string
  info: CompanyInfo | null
  customer: { phone: string | null; address: string | null } | null
  quote: SheetQuote
  taxes: TaxLine[]
  shape: QuoteShape
}

/**
 * The quote as the customer receives it (A4): company, customer, the work with size, count, unit price and total,
 * then the total before tax, each tax, the final total, notes, terms and signatures. It reads only the quote's own
 * figures: no material, cost, waste or margin is on it. One sheet for printing and for the customer's link.
 * With `parts` it is the factory's own copy instead: the parts take the place of the drawing, it says it is not for
 * the customer, and what is only for the customer (contact, terms, signatures) is left out. That copy with `priced`
 * off, for the workshop, has no money on it at all.
 */
export default function QuoteSheet({
  data,
  parts,
  priced = true,
  ref,
}: {
  data: SheetData
  parts?: ReactNode
  priced?: boolean
  ref?: Ref<HTMLElement>
}) {
  const { company, info, customer: c, quote: q, taxes, shape } = data
  const row = printRow(q)
  const when = dateText((q.issued_at ?? q.created_at).slice(0, 10))
  const mode = q.price_display

  return (
    <article ref={ref} className="sheet" aria-label={parts ? 'النسخة الداخلية' : 'عرض السعر'}>
      <header className="sheet-band">
        <div className="sheet-band-top">
          <div className="sheet-brand">
            <span className="sheet-logo">
              <WindowMark />
            </span>
            <div>
              <h1>{company}</h1>
              <div className="sheet-contact">
                {info?.company_address && <span>{info.company_address}</span>}
                {info?.company_phone && <span dir="ltr">{info.company_phone}</span>}
                {info?.tax_number && <span>الرقم الضريبي: {info.tax_number}</span>}
              </div>
            </div>
          </div>
          <div className="sheet-title">
            <span>{!parts ? 'عرض سعر' : priced ? 'نسخة داخلية - مش للعميل' : 'كشف خامات'}</span>
            <strong>#{q.number}</strong>
            {q.version > 1 && <span>نسخة {q.version}</span>}
          </div>
        </div>
        <div className="sheet-strip">
          <span>
            التاريخ: <b>{when}</b>
          </span>
          <span>
            الأعمال: <b>{q.window_name}</b>
          </span>
          {parts && (
            <span>
              العميل: <b>{q.customer_name}</b>
            </span>
          )}
          {q.status === 'draft' ? <span className="sheet-draft">مسودة غير معتمدة</span> : <span>معتمد</span>}
        </div>
      </header>

      {!parts && (
        <section className="sheet-grid">
          <div className="sheet-box">
            <h2>السادة / العميل</h2>
            <strong className="sheet-client">{q.customer_name}</strong>
            {c?.phone && <div dir="ltr">{c.phone}</div>}
            {c?.address && <div>{c.address}</div>}
          </div>
          <div className="sheet-box">
            <h2>بيانات العرض</h2>
            <div>رقم العرض: {quoteTitle(q)}</div>
            <div>التاريخ: {when}</div>
            <div>عدد الوحدات: {row.count}</div>
          </div>
        </section>
      )}

      <table className="sheet-items">
        <thead>
          <tr>
            <th>م</th>
            <th>البند</th>
            <th>المقاس</th>
            <th className="num">العدد</th>
            {priced && (
              <>
                <th className="num">سعر الوحدة</th>
                <th className="num">الإجمالي</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>1</td>
            <td>{row.name}</td>
            <td>{row.size}</td>
            <td className="num">{row.count}</td>
            {priced && (
              <>
                <td className="num">{money(row.unit)}</td>
                <td className="num">{money(row.total)}</td>
              </>
            )}
          </tr>
        </tbody>
      </table>

      {parts ?? <WindowDrawing shape={shape} width={q.width_cm} height={q.height_cm} />}

      <section className="sheet-mid">
        <div className="sheet-notes">
          {q.notes && (
            <div className="sheet-box">
              <h2>ملاحظات</h2>
              <div className="sheet-text">{q.notes}</div>
            </div>
          )}
          {!parts && info?.quote_terms && (
            <div className="sheet-box">
              <h2>الشروط والأحكام</h2>
              <div className="sheet-text">{info.quote_terms}</div>
            </div>
          )}
        </div>
        {priced && (
          <table className="sheet-totals">
            <tbody>
              {mode !== 'gross' && (
                <tr>
                  <td>{mode === 'net_only' ? 'إجمالي الأعمال (غير شامل الضريبة)' : 'إجمالي الأعمال قبل الضريبة'}</td>
                  <td>{money(q.net_total)}</td>
                </tr>
              )}
              {mode === 'net_plus_tax' &&
                taxes.map((t) => (
                  <tr key={t.name} className="tax">
                    <td>
                      {t.name} ({num(t.rate)}%)
                    </td>
                    <td>{money(t.amount)}</td>
                  </tr>
                ))}
              {mode !== 'net_only' && (
                <tr className="grand">
                  <td>{mode === 'gross' ? 'الإجمالي (شامل الضريبة)' : 'الإجمالي النهائي'}</td>
                  <td>{money(quoteTotal(q))}</td>
                </tr>
              )}
              {mode === 'net_only' && (
                <tr>
                  <td colSpan={2} className="sheet-label">
                    الأسعار غير شاملة الضريبة.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </section>

      {!parts && (
        <div className="sheet-sign">
          <div>
            <div className="sheet-label">عن الشركة</div>
            <div className="space" />
            <div className="line">{company || 'الشركة'}</div>
          </div>
          <div>
            <div className="sheet-label">الموافقة والتوقيع</div>
            <div className="space" />
            <div className="line">توقيع العميل</div>
          </div>
        </div>
      )}
      <footer className="sheet-foot">
        <span>
          {quoteTitle(q)} · {when}
        </span>
        <span dir="ltr" className="sheet-wordmark">
          ALUMETRIX
        </span>
      </footer>
    </article>
  )
}
