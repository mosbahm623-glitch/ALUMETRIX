import type { FormEvent, ReactNode } from 'react'
import { Calculator, FileText, ShieldCheck } from 'lucide-react'
import background from '../assets/login-bg.jpg'
import { Logo, LogoMark } from './Logo'

/** A sliding window drawn line by line, like a shop drawing, behind the sign-in card. */
function Blueprint() {
  return (
    <svg className="blueprint" viewBox="0 0 420 320" aria-hidden="true">
      <rect x="10" y="10" width="400" height="300" />
      <rect x="26" y="26" width="368" height="268" />
      <rect x="40" y="40" width="176" height="240" />
      <rect x="204" y="40" width="176" height="240" />
      <line x1="210" y1="26" x2="210" y2="294" />
      <path d="M 10 0 V -14 M 410 0 V -14 M 10 -8 H 410" />
      <path d="M 420 10 H 434 M 420 310 H 434 M 428 10 V 310" />
      <path d="M 70 160 H 110 M 300 160 H 340" />
    </svg>
  )
}

const FEATURES = [
  { icon: Calculator, text: 'تسعير دقيق من قايمة أسعار الخامات' },
  { icon: FileText, text: 'عروض أسعار معتمدة ومقفولة' },
  { icon: ShieldCheck, text: 'صلاحيات لكل واحد في الفريق' },
]

/** The sign-in screens: the factory sign as the backdrop, a drawing of a window, and a glass card with the form. */
export default function AuthShell({ onSubmit, children }: { onSubmit: (e: FormEvent) => void; children: ReactNode }) {
  return (
    <main className="login" style={{ backgroundImage: `url(${background})` }}>
      <section className="login-story" aria-hidden="true">
        <Blueprint />
        <p className="login-kicker">Engineering Solutions For Metals</p>
        <h2 className="login-headline">
          كل شباك، <span>بسعره الصح.</span>
        </h2>
        <ul className="login-features">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text}>
              <Icon size={18} />
              {text}
            </li>
          ))}
        </ul>
      </section>
      <form className="login-box" onSubmit={onSubmit}>
        <div className="login-top">
          <LogoMark size={56} />
          <Logo tagline />
        </div>
        {children}
      </form>
    </main>
  )
}
