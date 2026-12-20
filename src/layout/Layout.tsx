import { useState, type ReactNode } from 'react'
import { LogOut, Menu, Moon, Sun } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { LogoMark } from '../components/Logo'
import { versionText } from '../lib/core/format'
import { ROLE_LABEL } from '../lib/users/permissions'
import { canOpen, NAV } from './nav'
import { useRoute } from './route'
import { applyTheme, currentTheme, type Theme } from './theme'

const DESKTOP = '(min-width: 900px)'

export default function Layout({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const { profile, signOut } = auth
  const route = useRoute()
  const [open, setOpen] = useState(() => window.matchMedia(DESKTOP).matches)
  const [theme, setTheme] = useState<Theme>(currentTheme)
  const items = NAV.filter((i) => canOpen(i, auth))

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  return (
    <div className={`app ${open ? 'is-open' : 'is-closed'}`}>
      <header className="topbar">
        <button
          className="top-btn"
          onClick={() => setOpen(!open)}
          aria-label={open ? 'إخفاء القائمة' : 'إظهار القائمة'}
          aria-expanded={open}
          aria-controls="sidebar"
        >
          <Menu size={22} />
        </button>
        <a className="brand" href="#/home" aria-label="EGYsmart">
          <LogoMark size={30} />
          <span className="brand-name">
            EGY<span>smart</span>
          </span>
        </a>
        {profile?.company && <span className="company">{profile.company}</span>}
        <div className="top-actions">
          <button
            className="top-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
          >
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <span className="user">
            <span className="avatar" aria-hidden="true">
              {(profile?.full_name ?? 'م').trim().charAt(0)}
            </span>
            <span className="user-text">
              <span>{profile?.full_name ?? 'مستخدم'}</span>
              {profile && <span className="muted small">{ROLE_LABEL[profile.role]}</span>}
            </span>
          </span>
          <button className="top-btn" onClick={() => void signOut()} aria-label="تسجيل الخروج" title="تسجيل الخروج">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <aside id="sidebar" className="sidebar" aria-label="القائمة الرئيسية" inert={!open}>
        <nav>
          {items.map(({ path, label, icon: Icon }) => {
            const active = route === path || route.startsWith(`${path}/`)
            return (
              <a
                key={path}
                href={`#/${path}`}
                className={`nav-link ${active ? 'nav-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => !window.matchMedia(DESKTOP).matches && setOpen(false)}
              >
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
              </a>
            )
          })}
        </nav>
        <p className="app-version">{versionText()}</p>
      </aside>

      <main className="content">{children}</main>
    </div>
  )
}
