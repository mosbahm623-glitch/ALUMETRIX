import { useCallback, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useAsync } from '../../lib/core/useAsync'
import { dateText } from '../../lib/core/format'
import { fetchQuoteInputs, refreshQuoteModel, snapshotLines } from '../../lib/variables/variables'
import type { ModelSnapshot } from '../../lib/database.variables'

type Props = { quoteId: string; snapshot: ModelSnapshot; canRefresh: boolean; onRefreshed: () => void }

/** The model as it was when this quote took it (a frozen copy: later changes to the model don't reach it). */
export default function ModelSpec({ quoteId, snapshot, canRefresh, onRefreshed }: Props) {
  const load = useCallback(() => fetchQuoteInputs(quoteId), [quoteId])
  const inputs = useAsync(load)
  const [error, setError] = useState<string | null>(null)
  const lines = snapshotLines(snapshot, inputs.data)

  async function refresh() {
    if (!window.confirm('تاخد نسخة جديدة من إعدادات الموديل الحالية؟ القيم القديمة في العرض ده هتتغير.')) return
    const { error: err } = await refreshQuoteModel(quoteId)
    setError(err ? 'المقاس الحالي برا حدود الموديل الجديدة، أو ما اتحدّثش. جرّب تاني.' : null)
    if (!err) onRefreshed()
  }

  return (
    <details className="page-stack">
      <summary>
        مواصفات الموديل وقت العرض ({dateText(snapshot.captured_at.slice(0, 10))}) — {snapshot.model.product_type.name} ·{' '}
        {snapshot.model.opening_type.name} · {snapshot.model.system.name}
      </summary>
      <ul className="plain-list">
        {lines.map((l, i) => (
          <li key={i}>
            <strong>{l.label}</strong>
            {l.text && `: ${l.text}`}
          </li>
        ))}
      </ul>
      {canRefresh && (
        <button className="btn btn-ghost" onClick={() => void refresh()}>
          <RefreshCw size={16} aria-hidden="true" /> تحديث من الموديل
        </button>
      )}
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </details>
  )
}
