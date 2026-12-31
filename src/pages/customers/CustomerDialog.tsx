import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import { customerRow, deleteCustomer, saveCustomer, type Customer } from '../../lib/customers/customers'

type Props = {
  customer: Customer | null
  onClose: () => void
  /** gets the saved customer's id, or null when it was deleted */ onSaved: (id: string | null) => void
}

export default function CustomerDialog({ customer, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '',
    address: customer?.address ?? '',
    notes: customer?.notes ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const built = customerRow(form)
    if ('error' in built) return setError(built.error)
    setBusy(true)
    const { data, error: err } = await saveCustomer(built.row, customer?.id)
    setBusy(false)
    if (err || !data) return setError('ما اتحفظش، جرّب تاني')
    onSaved(data.id)
  }

  async function remove() {
    if (!customer || !window.confirm(`تمسح العميل "${customer.name}"؟ المسح نهائي.`)) return
    setBusy(true)
    const { error: err } = await deleteCustomer(customer.id)
    setBusy(false)
    if (err)
      return setError(err.code === '23503' ? 'العميل ده عنده عروض أسعار، فماينفعش يتمسح.' : 'ما اتمسحش، جرّب تاني')
    onSaved(null)
  }

  return (
    <Dialog title={customer ? 'تعديل عميل' : 'عميل جديد'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>الاسم</span>
          <input value={form.name} onChange={set('name')} required autoFocus />
        </label>
        <label className="field">
          <span>التليفون</span>
          <input value={form.phone} onChange={set('phone')} dir="ltr" inputMode="tel" />
        </label>
        <label className="field">
          <span>العنوان</span>
          <input value={form.address} onChange={set('address')} />
        </label>
        <label className="field">
          <span>ملاحظات</span>
          <textarea value={form.notes} onChange={set('notes')} rows={3} />
        </label>
        <FormActions busy={busy} error={error} onCancel={onClose} />
        {customer && (
          <button type="button" className="btn btn-ghost btn-danger" disabled={busy} onClick={() => void remove()}>
            مسح العميل
          </button>
        )}
      </form>
    </Dialog>
  )
}
