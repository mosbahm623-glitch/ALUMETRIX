import type { FormEvent, ReactNode } from 'react'
import { Logo, LogoMark } from './Logo'

/** The sign-in screens: the brand panel on one side, the form on the other (stacked on a phone). */
export default function AuthShell({ onSubmit, children }: { onSubmit: (e: FormEvent) => void; children: ReactNode }) {
  return (
    <main className="login">
      <section className="login-side" aria-hidden="true">
        <LogoMark size={132} />
        <Logo tagline />
        <p className="login-side-text">
          حلول هندسية متكاملة لمصانع الألوميتال: تسعير، خامات، وعروض أسعار في مكان واحد.
        </p>
      </section>
      <form className="login-box" onSubmit={onSubmit}>
        <div className="login-top">
          <LogoMark size={52} />
          <Logo />
        </div>
        {children}
      </form>
    </main>
  )
}
