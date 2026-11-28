import { en } from './en'
import { ro } from './ro'
import type { Dict } from './ro'

export type Lang = 'ro' | 'en'

export let t: Dict = ro
export let lang: Lang = 'ro'

export function setLang(l: Lang) {
  lang = l
  t = l === 'en' ? en : ro
}

export const locale = () => (lang === 'en' ? 'en-GB' : 'ro-RO')
export const defaultLang = (): Lang =>
  typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ro') ? 'ro' : 'en'
