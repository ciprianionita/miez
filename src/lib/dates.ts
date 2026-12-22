import { locale, t } from '../i18n'

const DAY = 864e5
const hm = (t: number) => new Date(t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

function dayWord(t: number) {
  const d = new Date(t), n = new Date()
  if (sameDay(d, n)) return 'today'
  if (sameDay(d, new Date(+n - DAY))) return 'yesterday'
  return null
}

const shortDate = (t: number) => {
  const d = new Date(t)
  return d.toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}),
  })
}

/** „Astăzi · 10:32”, „Ieri · 16:20”, „18 nov.” — pentru listă */
export function rel(timestamp: number) {
  const w = dayWord(timestamp)
  return w === 'today' ? t.dates.today(hm(timestamp))
    : w === 'yesterday' ? t.dates.yesterday(hm(timestamp))
      : shortDate(timestamp)
}

/** „Editat astăzi la 10:32” — pentru editor */
export function edited(timestamp: number) {
  const w = dayWord(timestamp)
  return w === 'today' ? t.dates.editedToday(hm(timestamp))
    : w === 'yesterday' ? t.dates.editedYesterday(hm(timestamp))
      : t.dates.editedOn(shortDate(timestamp), hm(timestamp))
}

/** „2026-12-22” în ora locală — titlul notiței zilei (toISOString ar da ziua UTC) */
export function dayKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Textul unui șablon cu {{date}} (ziua locală) și {{title}} înlocuite */
export const fillTemplate = (text: string, title: string, d = new Date()) =>
  text.replaceAll('{{date}}', dayKey(d)).replaceAll('{{title}}', title)
