import { useCallback, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { savePdf } from '../../lib/core/pdf'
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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <p className="center muted">بيحمّل...</p>
  if (failed || !data) return <p className="center msg msg-error">ما قدرناش نفتح العرض، اتأكد من النت وجرّب تاني</p>
  if (data.status !== 'ok') return <p className="center msg">{CLOSED[data.status]}</p>

  async function download() {
    if (!sheet.current || data?.status !== 'ok') return
    setBusy(true)
    try {
      await savePdf(sheet.current, pdfFileName(data.quote))
      setError(null)
    } catch {
      setError('ما قدرناش نعمل الملف، جرّب تاني')
    }
    setBusy(false)
  }

  return (
    <main className="page-stack print-page share-page">
      <div className="print-actions">
        <button className="btn btn-primary" onClick={() => void download()} disabled={busy}>
          <Download size={16} aria-hidden="true" /> {busy ? 'لحظة...' : 'تحميل PDF'}
        </button>
      </div>
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
      <QuoteSheet
        ref={sheet}
        data={{
          company: data.company ?? '',
          info: data.info,
          customer: data.customer,
          quote: data.quote,
          taxes: data.taxes,
          shape: data.shape ?? null,
        }}
      />
    </main>
  )
}
