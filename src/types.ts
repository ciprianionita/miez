// Modelul de date al aplicației. `body` e Markdown: o singură sursă de adevăr,
// din care editorul vizual (Tiptap) și modul Markdown citesc și scriu.
export type Notebook = { id: string; name: string; parent: string | null }

export type Note = {
  id: string
  title: string
  nb: string // id-ul carnetului sau 'inbox'
  tags: string[]
  fav: boolean
  pinned: boolean
  trashed: boolean
  created: number // timestamp ms
  updated: number
  body: string // Markdown
  deleted?: number // tombstone: ștearsă definitiv (timestamp ms), fără conținut; lipsește la notițele vii
}

export type View = 'all' | 'inbox' | 'fav' | 'recent' | 'trash' | `nb:${string}` | `tag:${string}`
export type Sort = 'updated' | 'created' | 'title'
export type Mode = 'visual' | 'md'
export type Pane = 'nav' | 'list' | 'editor' // doar pe mobil (≤767px)
export type Theme = 'light' | 'dark'

export type Db = { notebooks: Notebook[]; notes: Note[] }

export type { Lang } from './i18n'
