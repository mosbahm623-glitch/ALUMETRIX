import { useState } from 'react'
import { Calculator } from 'lucide-react'
import type { Line, Quote } from '../../lib/quotes/quotes'
import FillFromModel from './FillFromModel'

type Props = { quote: Quote; lines: Line[]; taxRate: number; onEditSize: () => void; onChanged: () => void }

/** Opens the model's quantities for this window; with no width or height yet, asks for them instead. */
export default function FillButton({ quote, lines, taxRate, onEditSize, onChanged }: Props) {
  const [open, setOpen] = useState(false)
  const { width_cm, height_cm, model_snapshot } = quote
  const missing = [width_cm === null && 'العرض', height_cm === null && 'الارتفاع'].filter(Boolean).join(' و')

  return (
    <div className="page-stack">
      <button className="btn btn-primary fill-btn" onClick={() => setOpen(true)}>
        <Calculator size={18} aria-hidden="true" /> املأ من الموديل
      </button>
      {open && missing && (
        <div className="msg msg-error" role="alert">
          <p>اكتب {missing} الأول عشان الكميات تتحسب.</p>
          <button className="btn btn-ghost btn-sm" onClick={onEditSize}>
            اكتب المقاس
          </button>
        </div>
      )}
      {open && width_cm !== null && height_cm !== null && model_snapshot && (
        <FillFromModel
          quote={{ ...quote, width_cm, height_cm, model_snapshot }}
          lines={lines}
          taxRate={taxRate}
          onClose={() => setOpen(false)}
          onChanged={onChanged}
        />
      )}
    </div>
  )
}
