import { useState, type FormEvent } from 'react'
import Dialog from '../../components/Dialog'
import FormActions from '../../components/FormActions'
import {
  newVersion,
  quoteTitle,
  versionErrorText,
  PRICING_LABEL,
  type Pricing,
  type Quote,
} from '../../lib/quotes/quotes'

type Props = { quote: Quote; onClose: () => void; onMade: (id: string) => void }

const NOTE: Record<Pricing, string> = {
  kept: 'كل سطر زي ما هو بالظبط: السعر وسعر القايمة وقتها وسبب أي تغيير ومين غيّره.',
  current: 'كل سطر بسعر القايمة النهارده، من غير أي سعر متغيّر.',
}

/** Before a new version is made, the person picks how it is priced. The issued quote itself never changes. */
export default function VersionDialog({ quote, onClose, onMade }: Props) {
  const [pricing, setPricing] = useState<Pricing | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!pricing) return setError('اختار الأسعار اللي النسخة الجديدة هتبدأ بيها')
    setBusy(true)
    const { data, error: err } = await newVersion(quote.id, pricing)
    setBusy(false)
    if (err || !data) return setError(versionErrorText(err?.message ?? ''))
    onMade(data)
  }

  return (
    <Dialog title="نسخة جديدة" subtitle={quoteTitle(quote)} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <fieldset className="rights">
          <legend>النسخة الجديدة تبدأ بأنهي أسعار؟</legend>
          {(Object.keys(PRICING_LABEL) as Pricing[]).map((p) => (
            <label key={p} className="check">
              <input type="radio" name="pricing" checked={pricing === p} onChange={() => setPricing(p)} />
              <span>
                <strong>{PRICING_LABEL[p]}</strong>
                <span className="muted small"> · {NOTE[p]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <p className="muted small">العرض المعتمد نفسه مش بيتغير، وبيفضل محفوظ بكل أسعاره وأسبابه.</p>
        <FormActions busy={busy} error={error} onCancel={onClose} submitLabel="اعمل النسخة" />
      </form>
    </Dialog>
  )
}
