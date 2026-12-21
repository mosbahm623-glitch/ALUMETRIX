import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { passwordProblem, resetPassword, type Account } from '../../lib/users/users'

type Props = { account: Account; onClose: () => void; onDone: () => void }

/** A temporary password for someone else: they choose their own at next sign-in. Optionally ends their open sessions. */
export default function ResetPasswordDialog({ account, onClose, onDone }: Props) {
  const [password, setPassword] = useState('')
  const [signOut, setSignOut] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const problem = passwordProblem(password)
    if (problem) return setError(problem)
    setBusy(true)
    const err = await resetPassword(account.id, password, signOut)
    setBusy(false)
    if (err) return setError(err)
    onDone()
  }

  return (
    <Dialog title="إعادة كلمة السر" subtitle={account.full_name ?? undefined} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>كلمة سر مؤقتة</span>
          <input dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" required />
        </label>
        <label className="check">
          <input type="checkbox" checked={signOut} onChange={(e) => setSignOut(e.target.checked)} />
          <span>اطرد الشخص من جلسته دلوقتي</span>
        </label>
        <p className="muted small">
          بلّغ الشخص بكلمة السر بنفسك. أول ما يدخل بيها بيختار كلمة سر خاصة بيه. لو سيبت الخانة من غير علامة، اللي داخل
          دلوقتي يفضل داخل لحد ما يخرج.
        </p>
        <FormActions busy={busy} error={error} onCancel={onClose} submitLabel="غيّر كلمة السر" />
      </form>
    </Dialog>
  )
}
