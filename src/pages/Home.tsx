import { canOpen, NAV } from '../layout/nav'
import { useAuth } from '../auth/AuthProvider'

/** The start page: a card for every page this account may open. Numbers come with the quotes (phase 4). */
export default function Home() {
  const auth = useAuth()
  const items = NAV.filter((i) => i.path !== 'home' && canOpen(i, auth))
  return (
    <div className="page-stack">
      <h1 className="page-title">أهلاً {auth.profile?.full_name ?? ''}</h1>
      <div className="tiles">
        {items.map(({ path, label, icon: Icon }) => (
          <a key={path} className="tile" href={`#/${path}`}>
            <Icon size={26} aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
      </div>
    </div>
  )
}
