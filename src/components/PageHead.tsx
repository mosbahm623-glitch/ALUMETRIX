import type { ReactNode } from 'react'

/** Page title (+ a short note) on one side, page actions on the other. */
export default function PageHead({ title, note, actions }: { title: string; note?: string; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        {note && <p className="muted small">{note}</p>}
      </div>
      {actions && <div className="head-actions">{actions}</div>}
    </div>
  )
}
