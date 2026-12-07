import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'

export default function AuthScreen() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const err = await signIn(email, password)
    setBusy(false)
    if (err) setError(err)
  }

  return (
    <main className="login">
      <form className="login-box" onSubmit={onSubmit}>
        <p className="brand login-brand">ALUMETRIX</p>
        <h1>تسجيل الدخول</h1>
        <p className="muted">تسعير وإدارة مصانع الألوميتال</p>

        <label className="field">
          <span>الإيميل</span>
          <span className="input-ic">
            <Mail size={18} aria-hidden="true" />
            <input
              type="email"
              dir="ltr"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </span>
        </label>
        <label className="field">
          <span>كلمة السر</span>
          <span className="input-ic">
            <Lock size={18} aria-hidden="true" />
            <input
              type={show ? 'text' : 'password'}
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShow(!show)}
              aria-label={show ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>

        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? 'لحظة...' : 'دخول'}
        </button>
        <p className="muted small">مش قادر تدخل؟ كلّم المسؤول عن حسابك.</p>
      </form>
    </main>
  )
}
