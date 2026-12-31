import { useCallback, useRef } from 'react'
import SavePdfButton from '../../components/SavePdfButton'
import { useAsync } from '../../lib/core/useAsync'
import { pdfFileName } from '../../lib/quotes/quotes'
import { fetchSharedQuote } from '../../lib/quotes/shares'
import QuoteSheet from './QuoteSheet'

/** Why a link opens nothing, in words for the customer (a stopped link and a wrong one read the same). */
const CLOSED = {
  missing: 'الرابط ده مش شغال. اطلب من الشركة رابط جديد.',
  expired: 'الرابط ده انتهى. اطلب من الشركة رابط جديد.',
}

/**
 * What the customer opens from the link: the quote's A4 sheet and a button that downloads it as PDF. No sign-in and
 * none of the app around it. The database gives this page one quote, by its secret token, and nothing else.
 */
export default function SharedQuote({ token }: { token: string }) {
  const { data, failed, loading } = useAsync(useCallback(() => fetchSharedQuote(token), [token]))
  const sheet = useRef<HTMLElement>(null)

  if (loading) return <p className="center muted">بيحمّل...</p>
  if (failed || !data) return <p className="center msg msg-error">ما قدرناش نفتح العرض، اتأكد من النت وجرّب تاني</p>
  if (data.status !== 'ok') return <p className="center msg">{CLOSED[data.status]}</p>

  return (
    <main className="page-stack print-page share-page">
      <div className="print-actions">
        <SavePdfButton sheet={sheet} fileName={pdfFileName(data.quote)} />
      </div>
      <QuoteSheet
        ref={sheet}
        data={{
          company: data.company ?? '',
          info: data.info,
          customer: data.customer,
          quote: data.quote,
          taxes: data.taxes,
          shape: data.shape,
        }}
      />
    </main>
  )
}
