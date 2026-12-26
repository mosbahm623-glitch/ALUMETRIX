import { useState } from 'react'
import Dialog from '../../components/Dialog'
import { useAsync } from '../../lib/core/useAsync'
import { fetchItems } from '../../lib/items/items'
import { fetchSystems, linkItem } from '../../lib/systems/systems'
import { copyItems } from '../../lib/systems/systems'

type Props = { systemId: string; linked: string[]; onClose: () => void; onDone: () => void }

/** Link library items to the system one by one, or copy the item list of another system. */
export default function LinkDialog({ systemId, linked, onClose, onDone }: Props) {
  const items = useAsync(fetchItems)
  const systems = useAsync(fetchSystems)
  const [itemId, setItemId] = useState('')
  const [sourceId, setSourceId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const free = (items.data ?? []).filter((i) => i.is_active && !linked.includes(i.id))

  async function run(action: () => PromiseLike<{ error: unknown }>, message: (n?: number) => string) {
    setBusy(true)
    const res = await action()
    setBusy(false)
    if (res.error) return setError('ما اتحفظش، جرّب تاني')
    setError(null)
    setDone(message((res as { data?: number }).data))
    setItemId('')
    onDone()
  }

  return (
    <Dialog title="ربط أصناف بالقطاع" onClose={onClose}>
      <div className="form">
        <label className="field">
          <span>صنف من المكتبة</span>
          <select value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">اختار الصنف</option>
            {free.map((i) => (
              <option key={i.id} value={i.id}>
                {i.code} · {i.name} ({i.category_name})
              </option>
            ))}
          </select>
        </label>
        <button
          className="btn btn-primary"
          disabled={busy || !itemId}
          onClick={() =>
            run(
              () => linkItem(systemId, itemId),
              () => 'اتربط الصنف',
            )
          }
        >
          ربط الصنف
        </button>
        <label className="field">
          <span>أو انسخ أصناف قطاع تاني (اللي موجود عندك مش بيتأثر)</span>
          <select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
            <option value="">اختار القطاع</option>
            {(systems.data ?? [])
              .filter((s) => s.id !== systemId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.item_count} صنف)
                </option>
              ))}
          </select>
        </label>
        <button
          className="btn btn-ghost"
          disabled={busy || !sourceId}
          onClick={() =>
            run(
              () => copyItems(systemId, sourceId),
              (n) => `اتضاف ${n ?? 0} صنف`,
            )
          }
        >
          نسخ الأصناف
        </button>
        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        {done && <p className="msg">{done}</p>}
      </div>
    </Dialog>
  )
}
