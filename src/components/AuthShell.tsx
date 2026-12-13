import type { FormEvent, ReactNode } from 'react'
import { UserRound } from 'lucide-react'
import scene from '../assets/login-bg.jpg'
import { Logo } from './Logo'

type Props = { title: string; note?: string; onSubmit: (e: FormEvent) => void; children: ReactNode }

/** The sign-in screens: a showroom with aluminium profiles on one side, the logo on a metal wall and the form under it. */
export default function AuthShell({ title, note, onSubmit, children }: Props) {
  return (
    <main className="login">
      <div className="login-scene" style={{ backgroundImage: `url(${scene})` }} aria-hidden="true" />
      <section className="login-wall">
        <Logo width={300} />
        <span className="login-rule" aria-hidden="true" />
        <form className="login-box" onSubmit={onSubmit}>
          <header className="login-head">
            <span className="login-avatar" aria-hidden="true">
              <UserRound size={30} />
            </span>
            <div>
              <h1>{title}</h1>
              {note && <p className="muted small">{note}</p>}
            </div>
          </header>
          {children}
        </form>
      </section>
      <span className="swoosh swoosh-top" aria-hidden="true" />
      <span className="swoosh swoosh-bottom" aria-hidden="true" />
    </main>
  )
}
