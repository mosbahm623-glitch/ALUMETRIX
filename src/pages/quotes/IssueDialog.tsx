import { useState } from 'react'
import Dialog from '../../components/Dialog'
import { money } from '../../lib/core/format'
import { issueQuote, quoteTitle, quoteTotal, type Quote } from '../../lib/quotes/quotes'

type Props = { quote: Quote; onClose: () => void; onIssued: () => void }

/** Asks once before locking the quote for good. */
export default function IssueDialog({ quote, onClose, onIssued }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onIssue() {
    setBusy(true)
    const { error: err } = await issueQuote(quote.id)
    setBusy(false)
    if (err) return setError('ما اتعتمدش، جرّب تاني')
    onIssued()
  }

  return (
    <Dialog title="اعتماد العرض" subtitle={quoteTitle(quote)} onClose={onClose}>
      <div className="form">
        <p>
          إجمالي العرض {money(quoteTotal(quote))} لـ {quote.customer_name}.
        </p>
        <p className="muted small">بعد الاعتماد العرض بيتقفل ومحدش يقدر يعدّله. أي تغيير بيبقى نسخة جديدة.</p>
        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="btn btn-primary" onClick={() => void onIssue()} disabled={busy}>
            {busy ? 'لحظة...' : 'اعتماد'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            إلغاء
          </button>
        </div>
      </div>
    </Dialog>
  )
}
