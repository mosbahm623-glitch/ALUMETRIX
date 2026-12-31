import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Printer } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import SavePdfButton from '../../components/SavePdfButton'
import { useAuth } from '../../auth/AuthProvider'
import { canPrint } from '../../lib/core/pdf'
import { useAsync } from '../../lib/core/useAsync'
import { fetchCustomer } from '../../lib/customers/customers'
import { fetchCompanyInfo } from '../../lib/settings/settings'
import { fetchLines, fetchParts, fetchQuote, fetchTaxLines, pdfFileName, quoteTitle } from '../../lib/quotes/quotes'
import { shapeOf } from '../../lib/quotes/drawing'
import PartsTable from './PartsTable'
import QuoteSheet from './QuoteSheet'

const COPIES = { customer: 'نسخة العميل', priced: 'خامات بالأسعار', parts: 'خامات بس' } as const
type Copy = keyof typeof COPIES

/**
 * The quote on A4 for the signed-in factory to print or save as PDF: the customer's copy (the same sheet as the
 * customer's link), the factory's own copy with the parts and their prices, or the parts alone. Someone who doesn't
 * see prices has only the last.
 */
export default function QuotePrint({ id }: { id: string }) {
  const { profile, seesPrices } = useAuth()
  const quote = useAsync(useCallback(() => fetchQuote(id), [id]))
  const taxes = useAsync(useCallback(() => fetchTaxLines(id), [id]))
  const q = quote.data
  const customer = useAsync(
    useCallback(() => (q ? fetchCustomer(q.customer_id) : Promise.resolve({ data: null, error: null })), [q]),
  )
  const company = useAsync(fetchCompanyInfo)
  const lines = useAsync(useCallback(() => fetchLines(id), [id]))
  const parts = useAsync(useCallback(() => fetchParts(id), [id]))
  const sheet = useRef<HTMLElement>(null)
  const [picked, setPicked] = useState<Copy>('customer')
  const copy = seesPrices ? picked : 'parts'
  const table = copy === 'priced' ? lines : parts

  // the browser names the saved PDF after the page, so the copies are not mixed up
  const title = q && `${quoteTitle(q)} - ${copy === 'customer' ? q.customer_name : COPIES[copy]}`
  useEffect(() => {
    if (!title) return
    const before = document.title
    document.title = title
    return () => {
      document.title = before
    }
  }, [title])

  if (quote.loading) return <p className="muted">بيحمّل...</p>
  if (quote.failed || !q) return <LoadFailed what="العرض ده" onRetry={quote.reload} />

  // an issued quote prints the details it was issued with, a draft those of today
  const details = q.issued_details ?? { company: profile?.company ?? '', info: company.data, customer: customer.data }

  // a file made before all of it is here would miss it
  const waiting = taxes.loading || customer.loading || company.loading || (copy !== 'customer' && !table.data)

  return (
    <div className="page-stack print-page">
      <a className="back-link" href={`#/quotes/${id}`}>
        <ArrowRight size={16} aria-hidden="true" /> رجوع للعرض
      </a>
      <div className="print-actions">
        {seesPrices && (
          <div className="segmented" role="group" aria-label="النسخة">
            {(Object.keys(COPIES) as Copy[]).map((c) => (
              <button key={c} aria-pressed={copy === c} className={copy === c ? 'on' : ''} onClick={() => setPicked(c)}>
                {COPIES[c]}
              </button>
            ))}
          </div>
        )}
        <SavePdfButton
          key={copy}
          sheet={sheet}
          fileName={pdfFileName(q, copy === 'customer' ? undefined : COPIES[copy])}
          disabled={waiting}
        />
        {canPrint() && (
          <button className="btn btn-ghost" disabled={waiting} onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> طباعة
          </button>
        )}
      </div>
      {copy !== 'customer' && table.failed && <LoadFailed what="الخامات" onRetry={table.reload} />}
      <QuoteSheet
        ref={sheet}
        priced={copy !== 'parts'}
        parts={
          copy === 'priced' ? (
            <PartsTable lines={lines.data ?? []} priced={{ quote: q, taxes: taxes.data ?? [] }} />
          ) : copy === 'parts' ? (
            <PartsTable lines={parts.data ?? []} />
          ) : undefined
        }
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
