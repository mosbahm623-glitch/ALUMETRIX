import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Printer } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { fetchCustomer } from '../../lib/customers/customers'
import { fetchCompanyInfo } from '../../lib/settings/settings'
import { fetchLines, fetchQuote, fetchTaxLines, quoteTitle } from '../../lib/quotes/quotes'
import { shapeOf } from '../../lib/quotes/drawing'
import PartsTable from './PartsTable'
import QuoteSheet from './QuoteSheet'

/**
 * The quote on A4 for the signed-in factory to print or save as PDF: the customer's copy (the same sheet as the
 * customer's link), or the factory's own copy with the parts and their prices.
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
  const lines = useAsync(useCallback(() => fetchLines(id), [id]))
  const [internal, setInternal] = useState(false)

  // the browser names the saved PDF after the page, so the two copies are not mixed up
  const title = q && `${quoteTitle(q)} - ${internal ? 'نسخة داخلية' : q.customer_name}`
  useEffect(() => {
    if (!title) return
    const before = document.title
    document.title = title
    return () => {
      document.title = before
    }
  }, [title])

  if (quote.loading) return <p className="muted">بيحمّل...</p>
  if (quote.failed || !q) return <p className="msg msg-error">ما قدرناش نجيب العرض ده</p>

  // an issued quote prints the details it was issued with, a draft those of today
  const details = q.issued_details ?? { company: profile?.company ?? '', info: company.data, customer: customer.data }

  return (
    <div className="page-stack print-page">
      <a className="back-link" href={`#/quotes/${id}`}>
        <ArrowRight size={16} aria-hidden="true" /> رجوع للعرض
      </a>
      <div className="print-actions">
        <div className="segmented" role="group" aria-label="النسخة">
          <button aria-pressed={!internal} className={internal ? '' : 'on'} onClick={() => setInternal(false)}>
            نسخة العميل
          </button>
          <button aria-pressed={internal} className={internal ? 'on' : ''} onClick={() => setInternal(true)}>
            نسخة داخلية بالخامات
          </button>
        </div>
        <button className="btn btn-primary" disabled={internal && !lines.data} onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> طباعة / حفظ PDF
        </button>
      </div>
      {internal && lines.failed && <LoadFailed what="الخامات" onRetry={lines.reload} />}
      <QuoteSheet
        parts={internal ? <PartsTable quote={q} lines={lines.data ?? []} taxes={taxes.data ?? []} /> : undefined}
        data={{
          company: details.company ?? '',
          info: details.info,
          customer: details.customer,
          quote: q,
          taxes: taxes.data ?? [],
          shape: shapeOf(q),
        }}
      />
    </div>
  )
}
