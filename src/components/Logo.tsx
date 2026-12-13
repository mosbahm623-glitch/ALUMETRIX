import logo from '../assets/logo.png'
import mark from '../assets/logo-mark.png'

/** The full EGYsmart logo as on the sign: the door and window, the name and the tagline. */
export function Logo({ width }: { width: number }) {
  return <img className="logo" src={logo} width={width} alt="EGYsmart" />
}

/** The door and window only, for small places like the top bar. */
export function LogoMark({ size }: { size: number }) {
  return <img className="logo-mark" src={mark} width={size} height={size} alt="" aria-hidden="true" />
}
