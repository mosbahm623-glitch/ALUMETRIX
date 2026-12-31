import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useUnsaved } from './useUnsaved'

type Props = { title: string; subtitle?: string; onClose: () => void; children: ReactNode }

/** Modal built on the native <dialog>: focus trap and Esc come for free. Asks before closing over unsaved typing. */
export default function Dialog({ title, subtitle, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressedOutside = useRef(false)
  const hasUnsaved = useUnsaved(ref)

  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
  }, [])

  const mayClose = () => !hasUnsaved() || window.confirm('اللي كتبته لسه ما اتحفظش. تقفل من غير حفظ؟')
  const close = () => {
    if (mayClose()) ref.current?.close()
  }
  /** On the dimmed page around the box (the box's own edge is also the <dialog> element, so its place decides). */
  const isOutside = (e: { target: EventTarget; clientX: number; clientY: number }) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box || e.target !== ref.current) return false
    return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onClose={onClose}
      onCancel={(e) => {
        if (e.target === ref.current && !mayClose()) e.preventDefault()
      }}
      onPointerDown={(e) => {
        pressedOutside.current = isOutside(e)
      }}
      onClick={(e) => {
        // a press that began inside (marking text in a box) and ended outside is not a wish to close
        if (pressedOutside.current && isOutside(e)) close()
      }}
    >
      <div className="dialog-head">
        <div>
          {subtitle && <div className="muted small">{subtitle}</div>}
          <h2 id="dialog-title">{title}</h2>
        </div>
        <button type="button" className="icon-btn" aria-label="إغلاق" onClick={close}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
