import { useCallback } from 'react'
import { ArrowRight, Printer } from 'lucide-react'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { fetchCustomer } from '../../lib/customers/customers'
import { fetchCompanyInfo } from '../../lib/settings/settings'
import { fetchQuote, fetchTaxLines } from '../../lib/quotes/quotes'
import { shapeOf } from '../../lib/quotes/drawing'
import QuoteSheet from './QuoteSheet'

/** The quote on A4 for the signed-in factory to print or save as PDF. The sheet itself is shared with the customer's link. */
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

  // an issued quote prints the details it was issued with, a draft those of today
  const details = q.issued_details ?? { company: profile?.company ?? '', info: company.data, customer: customer.data }

  return (
    <div className="page-stack print-page">
      <a className="back-link" href={`#/quotes/${id}`}>
        <ArrowRight size={16} aria-hidden="true" /> رجوع للعرض
      </a>
      <div className="print-actions">
        <button className="btn btn-primary" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> طباعة / حفظ PDF
        </button>
      </div>
      <QuoteSheet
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
