import { canOpen, NAV } from '../layout/nav'
import { useAuth } from '../auth/AuthProvider'

/** Shown when the account may not open the page; offers the first page it can open. */
export default function NoAccess() {
  const auth = useAuth()
  const first = NAV.find((i) => i.path !== 'home' && canOpen(i, auth))
  return (
    <div className="page-stack">
      <h1 className="page-title">مفيش صلاحية للصفحة دي</h1>
      <p className="muted">اطلب من الأدمن يفتحهالك.</p>
      {first ? (
        <a className="btn btn-ghost" href={`#/${first.path}`}>
          روح لـ {first.label}
        </a>
      ) : (
        <p className="muted">حسابك لسه ملوش صلاحيات على أي صفحة.</p>
      )}
    </div>
  )
}
