import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { createAccount, newAccountProblem, type NewAccount } from '../../lib/users/users'
import RoleSelect from './RoleSelect'

export default function NewAccountDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<NewAccount>({ full_name: '', email: '', password: '', role: 'user' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const problem = newAccountProblem(form)
    if (problem) return setError(problem)
    setBusy(true)
    const err = await createAccount(form)
    setBusy(false)
    if (err) return setError(err)
    onSaved()
  }

  return (
    <Dialog title="حساب جديد" onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>الاسم</span>
          <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
        </label>
        <label className="field">
          <span>الإيميل</span>
          <input
            type="email"
            dir="ltr"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
        </label>
        <label className="field">
          <span>كلمة سر مؤقتة</span>
          <input
            dir="ltr"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            autoComplete="off"
            required
          />
        </label>
        <RoleSelect value={form.role} onChange={(role) => setForm({ ...form, role })} />
        <p className="muted small">المستخدم العادي بيبدأ من غير صفحات، وبعدين تفتحله اللي محتاجه.</p>
        <FormActions busy={busy} error={error} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
