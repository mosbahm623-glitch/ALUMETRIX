import { useEffect, useState, type FormEvent } from 'react'
import FormActions from '../../components/FormActions'
import LoadFailed from '../../components/LoadFailed'
import { useAsync } from '../../lib/core/useAsync'
import { companyInfoForm, fetchCompanyInfo, saveCompanyInfo } from '../../lib/settings/settings'

/** What is printed on every quote: phone, address, tax number and the standing terms. */
export default function CompanyDetails() {
  const { data, loading, failed, reload } = useAsync(fetchCompanyInfo)
  const [form, setForm] = useState(companyInfoForm(null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => setForm(companyInfoForm(data)), [data])
  const set = (patch: Partial<typeof form>) => {
    setSaved(false)
    setForm({ ...form, ...patch })
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error: err } = await saveCompanyInfo(form)
    setBusy(false)
    setError(err ? 'ما اتحفظش، جرّب تاني' : null)
    setSaved(!err)
    if (!err) reload()
  }

  return (
    <section className="page-stack">
      <h2>بيانات الشركة على عرض السعر</h2>
      {failed && <LoadFailed what="بيانات الشركة" onRetry={reload} />}
      <form className="form" onSubmit={onSubmit}>
        <div className="field-row">
          <label className="field">
            <span>التليفون</span>
            <input value={form.phone} onChange={(e) => set({ phone: e.target.value })} dir="ltr" />
          </label>
          <label className="field">
            <span>الرقم الضريبي</span>
            <input value={form.taxNumber} onChange={(e) => set({ taxNumber: e.target.value })} dir="ltr" />
          </label>
        </div>
        <label className="field">
          <span>العنوان</span>
          <input value={form.address} onChange={(e) => set({ address: e.target.value })} />
        </label>
        <label className="field">
          <span>الشروط (بتظهر في آخر كل عرض)</span>
          <textarea rows={5} value={form.terms} onChange={(e) => set({ terms: e.target.value })} />
        </label>
        <FormActions busy={busy || loading || failed} error={error} onCancel={() => setForm(companyInfoForm(data))} />
        {saved && <p className="msg">اتحفظ</p>}
      </form>
    </section>
  )
}
