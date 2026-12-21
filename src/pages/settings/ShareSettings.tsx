import { useState, type FormEvent } from 'react'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { fetchShareDays, saveShareDays, shareDaysValue } from '../../lib/settings/settings'

/** How many days the link sent to a customer stays open. Empty: it stays open until someone stops it. */
export default function ShareSettings() {
  const { data, loading, reload } = useAsync(fetchShareDays)
  const [days, setDays] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  if (loading) return null
  const shown = days ?? String(data?.share_days ?? '')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const parsed = shareDaysValue(shown)
    if ('error' in parsed) return setError(parsed.error)
    setBusy(true)
    const { error: err } = await saveShareDays(parsed.value)
    setBusy(false)
    setError(err ? 'ما اتحفظش، جرّب تاني' : null)
    setSaved(!err)
    if (!err) {
      setDays(null)
      reload()
    }
  }

  return (
    <section className="page-stack">
      <h2>رابط العميل</h2>
      <form className="form" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>الرابط يفضل شغال كام يوم؟</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={3650}
            value={shown}
            onChange={(e) => {
              setSaved(false)
              setDays(e.target.value)
            }}
          />
        </label>
        <p className="muted small">
          سيبها فاضية لو الرابط مايخلصش لوحده. التغيير بيمشي على الروابط الجديدة بس، واللي اتعمل قبل كده بيفضل زي ما هو.
        </p>
        <FormActions busy={busy} error={error} onCancel={() => setDays(null)} />
        {saved && <p className="msg">اتحفظ</p>}
      </form>
    </section>
  )
}
