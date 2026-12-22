// Dialogul contului (7.5): magic link când nu e nimeni conectat, deconectare când e.
import { useEffect, useRef, useState } from 'react'
import { CircleAlert, HardDrive, LogOut, Mail, MailCheck, UserRound, X } from 'lucide-react'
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

  useEffect(() => {
    dialogRef.current?.showModal()
    // React nu pune `autofocus` în DOM, deci showModal ar alege butonul X
    dialogRef.current?.querySelector('input')?.focus()
  }, [])
  const close = () => dialogRef.current?.close()

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try { await action() } catch (e) { setError(t.account.error(e instanceof Error ? e.message : String(e))) }
    setBusy(false)
  }

  const errorLine = error && (
    <p id="accountError" role="alert" className="account-error">
      <CircleAlert className="od-icon" aria-hidden="true" />{error}
    </p>
  )

  return (
    <dialog
      ref={dialogRef}
      className="account-dialog"
      aria-labelledby="accountTitle"
      onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) close() }}
    >
      <header className="account-head">
        <span className="account-badge" aria-hidden="true"><UserRound className="od-icon" /></span>
        <div className="od-field od-fill">
          <h2 id="accountTitle">{t.account.title}</h2>
          {!account && !sentTo && <p>{t.account.subtitle}</p>}
        </div>
        <button type="button" className="icon-btn" aria-label={t.account.close} title={t.account.close} onClick={close}>
          <X className="od-icon" aria-hidden="true" />
        </button>
      </header>

      {account ? (
        <div className="account-body">
          <div className="account-user">
            <span className="avatar" aria-hidden="true">{account[0]?.toUpperCase()}</span>
            <span className="od-field od-fill">
              <span className="od-truncate">{account}</span>
              <span>{t.account.signedInNote}</span>
            </span>
          </div>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(signOut)}>
            <LogOut className="od-icon" aria-hidden="true" />{t.account.signOut}
          </button>
          {errorLine}
        </div>
      ) : sentTo ? (
        <div className="empty account-sent" role="status">
          <MailCheck className="od-icon" aria-hidden="true" />
          <h2>{t.account.sentTitle}</h2>
          <p>{t.account.sent} <strong>{sentTo}</strong>. {t.account.sentHint}</p>
          <button type="button" className="btn btn-ghost" onClick={() => setSentTo(null)}>{t.account.useAnother}</button>
        </div>
      ) : (
        <form
          className="account-body"
          onSubmit={event => {
            event.preventDefault()
            const to = email.trim()
            run(async () => { await sendMagicLink(to); setSentTo(to) })
          }}
        >
          <label htmlFor="accountEmail">{t.account.email}</label>
          <input
            id="accountEmail"
            type="email"
            required
            autoComplete="email"
            placeholder={t.account.placeholder}
            aria-invalid={!!error}
            aria-describedby={error ? 'accountError' : undefined}
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
          {errorLine}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Mail className="od-icon" aria-hidden="true" />{busy ? t.account.sending : t.account.send}
          </button>
        </form>
      )}

      <p className="account-note"><HardDrive className="od-icon" aria-hidden="true" />{t.account.note}</p>
    </dialog>
  )
}
