import { useCallback, useState } from 'react'
import { Copy, Link2Off } from 'lucide-react'
import Dialog from '../../components/Dialog'
import { useAsync } from '../../lib/core/useAsync'
import { quoteTitle, type Quote } from '../../lib/quotes/quotes'
import { createShare, fetchShare, revokeShare, shareEndDay, shareState, shareUrl } from '../../lib/quotes/shares'

/** The customer's link for an issued quote: make it, copy it, stop it, make a new one (the old one stops). */
export default function ShareDialog({ quote, onClose }: { quote: Quote; onClose: () => void }) {
  const share = useAsync(useCallback(() => fetchShare(quote.id), [quote.id]))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [now] = useState(() => new Date())
  const s = share.data
  const state = shareState(s, now)
  const url = s ? shareUrl(window.location.origin, import.meta.env.BASE_URL, s.token) : ''

  async function run(action: PromiseLike<{ error: unknown }>, failed: string) {
    setBusy(true)
    const { error: err } = await action
    setBusy(false)
    setCopied(false)
    setError(err ? failed : null)
    if (!err) share.reload()
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setError(null)
    } catch {
      setError('ما اتنسخش، انسخ الرابط بإيدك')
    }
  }

  return (
    <Dialog title="رابط للعميل" subtitle={quoteTitle(quote)} onClose={onClose}>
      <div className="form">
        {share.loading ? (
          <p className="muted">بيحمّل...</p>
        ) : share.failed ? (
          <p className="msg msg-error">ما قدرناش نجيب الرابط، جرّب تاني</p>
        ) : (
          <>
            {state === 'none' && <p className="muted">لسه مفيش رابط للعميل. العميل يفتحه من غير حساب وينزّله PDF.</p>}
            {state === 'ended' && s && <p className="msg msg-error">الرابط انتهى يوم {shareEndDay(s)}.</p>}
            {state === 'live' && s && (
              <>
                <p>الرابط شغال {s.expires_at ? `لحد ${shareEndDay(s)}` : 'ومالوش تاريخ انتهاء'}.</p>
                <label className="field">
                  <span>رابط العميل</span>
                  <input readOnly value={url} dir="ltr" onFocus={(e) => e.currentTarget.select()} />
                </label>
                <p className="muted small">عمل رابط جديد بيوقف الرابط ده.</p>
              </>
            )}
            {copied && <p className="msg">اتنسخ</p>}
          </>
        )}
        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          {state === 'live' && (
            <button className="btn btn-primary" onClick={() => void copy()}>
              <Copy size={16} aria-hidden="true" /> نسخ الرابط
            </button>
          )}
          {!share.loading && !share.failed && (
            <button
              className={state === 'live' ? 'btn btn-ghost' : 'btn btn-primary'}
              disabled={busy}
              onClick={() => void run(createShare(quote.id), 'ما اتعملش الرابط، جرّب تاني')}
            >
              {state === 'none' ? 'عمل رابط' : 'عمل رابط جديد'}
            </button>
          )}
          {state === 'live' && (
            <button
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => void run(revokeShare(quote.id), 'ما اتوقفش الرابط، جرّب تاني')}
            >
              <Link2Off size={16} aria-hidden="true" /> إيقاف الرابط
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            إغلاق
          </button>
        </div>
      </div>
    </Dialog>
  )
}
