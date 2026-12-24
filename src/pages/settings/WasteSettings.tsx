import { useState, type FormEvent } from 'react'
import FormActions from '../../components/FormActions'
import { useAsync } from '../../lib/core/useAsync'
import { fetchSettings, saveWaste, wasteValue } from '../../lib/settings/settings'

/** The waste percent added to the profiles when a quote is filled from its model. */
export default function WasteSettings() {
  const { data, reload } = useAsync(fetchSettings)
  const [typed, setTyped] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  if (!data) return null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const parsed = wasteValue(typed ?? String(data!.waste_percent))
    if ('error' in parsed) return setError(parsed.error)
    setBusy(true)
    const { error: err } = await saveWaste(parsed.value)
    setBusy(false)
    setError(err ? 'ما اتحفظش، جرّب تاني' : null)
    setSaved(!err)
    if (!err) reload()
  }

  return (
    <section className="page-stack">
      <h2>حساب الكميات</h2>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>نسبة الهدر %</span>
          <input
            inputMode="decimal"
            dir="ltr"
            value={typed ?? String(data.waste_percent)}
            onChange={(e) => {
              setSaved(false)
              setTyped(e.target.value)
            }}
          />
        </label>
        <p className="muted small">
          بتتضاف على مكونات القطاع بس لما تملأ عرض من الموديل. العروض اللي اتملت قبل كده مش بتتغير.
        </p>
        <FormActions busy={busy} error={error} onCancel={() => setTyped(null)} />
        {saved && <p className="msg">اتحفظ</p>}
      </form>
    </section>
  )
}
