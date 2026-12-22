// Dialogul contului (7.5): magic link când nu e nimeni conectat, deconectare când e.
import { useEffect, useRef, useState } from 'react'
import { sendMagicLink, signOut } from '../../lib/auth'
import { t } from '../../i18n'
import { useMiez } from '../../store/useMiez'

export default function Account({ onClose }: { onClose: () => void }) {
  const account = useMiez(s => s.account)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { dialogRef.current?.showModal() }, [])

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try { await action() } catch (e) { setError(t.account.error(e instanceof Error ? e.message : String(e))) }
    setBusy(false)
  }

  return (
    <dialog
      ref={dialogRef}
      className="account-dialog"
      aria-labelledby="accountTitle"
      onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close() }}
    >
      <h2 id="accountTitle">{t.account.title}</h2>
      <p className="account-note">{t.account.note}</p>
      {account ? (
        <>
          <p>{t.account.signedInAs(account)}</p>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(signOut)}>
            {t.account.signOut}
          </button>
        </>
      ) : sentTo ? (
        <p role="status">{t.account.sent(sentTo)}</p>
      ) : (
        <form
          onSubmit={event => {
            event.preventDefault()
            const to = email.trim()
            run(async () => { await sendMagicLink(to); setSentTo(to) })
          }}
        >
          <label htmlFor="accountEmail">{t.account.email}</label>
          <input id="accountEmail" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? t.account.sending : t.account.send}</button>
        </form>
      )}
      {error && <p role="alert" className="account-error">{error}</p>}
      <button type="button" className="btn" onClick={() => dialogRef.current?.close()}>{t.account.close}</button>
    </dialog>
  )
}
