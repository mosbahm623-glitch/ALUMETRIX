import { Component, type ReactNode } from 'react'

/** A page that breaks shows this instead of a blank screen; the rest of the app stays. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="page-stack center" role="alert">
        <div className="page-stack">
          <p>حصلت مشكلة في الصفحة دي. بياناتك المحفوظة زي ما هي.</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            حمّل الصفحة تاني
          </button>
        </div>
      </div>
    )
  }
}
