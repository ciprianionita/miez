import { useEffect } from 'react'
import { useMiez } from '../../store/useMiez'

export default function Toast() {
  const toast = useMiez(s => s.toast)
  const hideToast = useMiez(s => s.hideToast)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(hideToast, toast.actionLabel ? 6000 : 3000)
    return () => window.clearTimeout(timer)
  }, [hideToast, toast])

  if (!toast) return null

  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{toast.msg}</span>
      {toast.actionLabel && (
        <button
          type="button"
          onClick={() => {
            hideToast()
            toast.action?.()
          }}
        >
          {toast.actionLabel}
        </button>
      )}
    </div>
  )
}
