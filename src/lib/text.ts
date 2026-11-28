import { t } from '../i18n'

// Normalizare pentru căutare: litere mici, fără diacritice („Călătorii” → „calatorii”).
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export const uid = () => Math.random().toString(36).slice(2, 10)

// Markdown → text simplu, pentru preview în listă, căutare și numărul de cuvinte.
export const plain = (md: string) =>
  md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*] \[[ xX]\] /gm, '')
    .replace(/^\s*([-*]|\d+\.) /gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

export const countLabel = (n: number) => t.count.notes(n)
export const wordLabel = (n: number) => t.count.words(n)

// Serializatorul @tiptap/markdown escapează `[`, `]`, `_`… în text (`\[\[Titlu\]\]`).
// Wikilinks-urile trebuie să rămână `[[Titlu]]` ca backlinks-urile să le găsească.
export const unescapeWikilinks = (md: string) =>
  md.replace(/\\\[\\\[(.+?)\\\]\\\]/g, (_, inner: string) => `[[${inner.replace(/\\([\\`*_[\]~])/g, '$1')}]]`)
