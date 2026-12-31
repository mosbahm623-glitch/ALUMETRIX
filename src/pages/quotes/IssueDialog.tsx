import { useState } from 'react'
import Dialog from '../../components/Dialog'
import { money } from '../../lib/core/format'
import { issueErrorText, issueQuote, quoteTitle, quoteTotal, type Quote } from '../../lib/quotes/quotes'

type Props = {
  quote: Quote
  /** some lines were worked out for another size or choice */
  outOfDate: boolean
  /** what the model asks for and the quote does not have */
  missing: string[]
  onClose: () => void
  onIssued: () => void
}

/** Asks once before locking the quote for good. Old quantities stop it; missing parts need a clear yes. */
export default function IssueDialog({ quote, outOfDate, missing, onClose, onIssued }: Props) {
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onIssue() {
    setBusy(true)
    const { error: err } = await issueQuote(quote.id)
    setBusy(false)
    if (err) return setError(issueErrorText(err.message))
    onIssued()
  }

  return (
    <Dialog title="اعتماد العرض" subtitle={quoteTitle(quote)} onClose={onClose}>
      <div className="form">
        <p>
          إجمالي العرض {money(quoteTotal(quote))} لـ {quote.customer_name}.
        </p>
        <p className="muted small">بعد الاعتماد العرض بيتقفل ومحدش يقدر يعدّله. أي تغيير بيبقى نسخة جديدة.</p>
        {outOfDate && <p className="msg msg-error">{issueErrorText('out of date')}</p>}
        {!outOfDate && missing.length > 0 && (
          <div className="msg msg-error">
            <p>ناقص من العرض، ومش محسوب في الإجمالي: {missing.join('، ')}.</p>
            <label className="check">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span>عارف إنهم ناقصين، اعتمد العرض كده</span>
            </label>
          </div>
        )}
        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            className="btn btn-primary"
            onClick={() => void onIssue()}
            disabled={busy || outOfDate || (missing.length > 0 && !accepted)}
          >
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
