import { useState } from 'react'
import Dialog from '../../components/Dialog'
import { deleteAccount, type Account } from '../../lib/users/users'

type Props = { account: Account; onClose: () => void; onDone: () => void }

/** Asks once before deleting an account for good. An account named on any record is refused, with the reason. */
export default function DeleteAccountDialog({ account, onClose, onDone }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onDelete() {
    setBusy(true)
    const err = await deleteAccount(account.id)
    setBusy(false)
    if (err) return setError(err)
    onDone()
  }

  return (
    <Dialog title="مسح الحساب" subtitle={account.full_name ?? undefined} onClose={onClose}>
      <div className="form">
        <p>هتمسح الحساب ده نهائي، ومفيش رجوع. الشخص مش هيقدر يدخل التطبيق تاني.</p>
        <p className="muted small">لو عايز توقفه بس وتفضل بياناته، عطّل الحساب من "تعديل حساب".</p>
        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="btn btn-danger" onClick={() => void onDelete()} disabled={busy}>
            {busy ? 'لحظة...' : 'مسح نهائي'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            إلغاء
          </button>
        </div>
      </div>
    </Dialog>
  )
}
