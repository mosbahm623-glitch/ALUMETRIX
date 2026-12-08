import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthProvider'

/** First sign-in with a password the admin typed: the person chooses their own before anything else. */
export default function ChangePassword() {
  const { setOwnPassword, signOut } = useAuth()
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError('كلمة السر لازم 8 حروف أو أرقام على الأقل')
    if (password !== again) return setError('كلمتين السر مش زي بعض')
    setBusy(true)
    const err = await setOwnPassword(password)
    setBusy(false)
    if (err) setError(err)
  }

  return (
    <main className="login">
      <form className="login-box" onSubmit={onSubmit}>
        <p className="brand login-brand">ALUMETRIX</p>
        <h1>اختار كلمة سر جديدة</h1>
        <p className="muted">دي أول مرة تدخل. اختار كلمة سر خاصة بيك بدل اللي الأدمن كتبها.</p>
        <label className="field">
          <span>كلمة السر الجديدة</span>
          <input
            type="password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        <label className="field">
          <span>اكتبها تاني</span>
          <input
            type="password"
            dir="ltr"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? 'لحظة...' : 'حفظ كلمة السر'}
        </button>
        <button className="btn btn-ghost btn-block" type="button" onClick={() => void signOut()}>
          تسجيل الخروج
        </button>
      </form>
    </main>
  )
}
