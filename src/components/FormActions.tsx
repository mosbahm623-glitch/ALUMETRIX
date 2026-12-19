/** The error line and the save / cancel buttons at the foot of every form. */
export default function FormActions({
  busy,
  error,
  onCancel,
  submitLabel = 'حفظ',
}: {
  busy: boolean
  error: string | null
  onCancel: () => void
  submitLabel?: string
}) {
  return (
    <>
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'لحظة...' : submitLabel}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>
          إلغاء
        </button>
      </div>
    </>
  )
}
