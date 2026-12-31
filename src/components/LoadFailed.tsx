/** What didn't load ("العروض"), and a button to ask for it again. */
export default function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="msg msg-error load-failed" role="alert">
      <span>ما قدرناش نجيب {what}</span>
      <button type="button" className="btn btn-sm" onClick={onRetry}>
        جرّب تاني
      </button>
    </div>
  )
}
