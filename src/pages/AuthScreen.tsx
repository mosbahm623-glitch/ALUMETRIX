import { useState, type FormEvent } from 'react'
import { CircleHelp, Eye, EyeOff, LogIn, Lock, Mail } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import AuthShell from '../components/AuthShell'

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
    <AuthShell title="الدخول لحسابك" note="أهلاً بيك، سجّل دخولك عشان تكمل شغلك" onSubmit={onSubmit}>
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
        <LogIn size={20} aria-hidden="true" />
        {busy ? 'لحظة...' : 'دخول'}
      </button>
      <p className="login-or">
        <span>أو</span>
      </p>
      <p className="login-help">
        <CircleHelp size={20} aria-hidden="true" />
        مش قادر تدخل؟ كلّم المسؤول عن حسابك.
      </p>
    </AuthShell>
  )
}
