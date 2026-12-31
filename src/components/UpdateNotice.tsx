import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * A new version waits until the person asks for it, so a reload never takes what they are typing. With `auto` (the
 * customer's link, where nothing is typed) it is taken at once.
 */
export default function UpdateNotice({ auto = false }: { auto?: boolean }) {
  const {
    needRefresh: [ready],
    updateServiceWorker,
  } = useRegisterSW()
  useEffect(() => {
    if (ready && auto) void updateServiceWorker(true)
  }, [ready, auto, updateServiceWorker])
  if (!ready || auto) return null
  return (
    <div className="update-notice" role="status">
      <span>فيه نسخة جديدة من البرنامج. احفظ اللي في إيدك الأول.</span>
      <button className="btn btn-primary btn-sm" onClick={() => void updateServiceWorker(true)}>
        حدّث دلوقتي
      </button>
    </div>
  )
}
