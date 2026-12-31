import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { MODULES, PRICES_LABEL, type Level, type Module } from '../../lib/users/permissions'
import { saveAccount, setRight, type Account } from '../../lib/users/users'
import RoleSelect from './RoleSelect'

type Props = { account: Account; onClose: () => void; onSaved: () => void; onReset: () => void; onDelete: () => void }

export default function AccountDialog({ account, onClose, onSaved, onReset, onDelete }: Props) {
  const [name, setName] = useState(account.full_name ?? '')
  const [role, setRole] = useState(account.role)
  const [active, setActive] = useState(account.is_active)
  const [rights, setRights] = useState<Partial<Record<Module, Level>>>(
    Object.fromEntries(account.rights.map((r) => [r.module, r.level])),
  )
  const [seesPrices, setSeesPrices] = useState(account.sees_prices)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('اكتب الاسم')
    setBusy(true)
    const saved = await saveAccount(account.id, {
      full_name: name.trim(),
      role,
      is_active: active,
      sees_prices: seesPrices,
    })
    // only the rights that changed are sent
    const changed = MODULES.filter(
      (m) => (rights[m.id] ?? null) !== (account.rights.find((r) => r.module === m.id)?.level ?? null),
    )
    const results = saved.error
      ? []
      : await Promise.all(changed.map((m) => setRight(account.id, m.id, rights[m.id] ?? null)))
    setBusy(false)
    if (saved.error || results.some((r) => r.error)) return setError('ما اتحفظش، جرّب تاني')
    onSaved()
  }

  return (
    <Dialog title="تعديل حساب" subtitle={account.full_name ?? undefined} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>الاسم</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <RoleSelect value={role} onChange={setRole} />
        {role === 'user' ? (
          <fieldset className="rights">
            <legend>الصفحات</legend>
            {MODULES.map((m) => (
              <label key={m.id} className="field right-row">
                <span>{m.label}</span>
                <select
                  value={rights[m.id] ?? ''}
                  onChange={(e) => setRights({ ...rights, [m.id]: (e.target.value || undefined) as Level | undefined })}
                >
                  <option value="">مقفولة</option>
                  <option value="view">عرض بس</option>
                  <option value="edit" disabled={m.id === 'quotes' && !seesPrices}>
                    عرض وتعديل
                  </option>
                </select>
              </label>
            ))}
            <label className="field right-row">
              <span>بيشوف إيه</span>
              <select
                value={seesPrices ? 'with' : 'without'}
                onChange={(e) => {
                  const on = e.target.value === 'with'
                  setSeesPrices(on)
                  // changing a quote needs its prices
                  if (!on && rights.quotes === 'edit') setRights({ ...rights, quotes: 'view' })
                }}
              >
                <option value="with">{PRICES_LABEL.with}</option>
                <option value="without">{PRICES_LABEL.without}</option>
              </select>
            </label>
            {!seesPrices && (
              <p className="muted small">
                هيشوف الخامات وكمياتها من غير أي سعر أو إجمالي، ويطبعها. ومش هيقدر يعمل عرض أو يعدّله.
              </p>
            )}
          </fieldset>
        ) : (
          <p className="muted small">الأدمن والمالك بيفتحوا كل الصفحات.</p>
        )}
        <label className="check">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span>الحساب شغّال (لو اتشالت العلامة، الشخص مش هيقدر يدخل)</span>
        </label>
        <FormActions busy={busy} error={error} onCancel={onClose} />
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onReset}>
            إعادة كلمة السر
          </button>
          <button type="button" className="btn btn-danger" onClick={onDelete}>
            مسح الحساب
          </button>
        </div>
      </form>
    </Dialog>
  )
}
