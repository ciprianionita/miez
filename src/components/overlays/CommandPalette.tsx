import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays, Code, CopyPlus, Download, FileDown, FileText, FolderPlus, Inbox, Languages, Moon, Network, Plus, Search, Star, Sun, Trash2, Upload,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import {
  allNotesFileName, allNotesToMarkdown, backupFileName, makeBackup, markdownToNote, noteFileName, noteToMarkdown, parseBackup,
} from '../../lib/backup'
import { downloadText, pickFiles, pickTextFile } from '../../lib/download'
import { dayKey, fillTemplate } from '../../lib/dates'
import { findByTitle, live, nbPath } from '../../lib/notes'
import { norm, plain } from '../../lib/text'
import { useMiez } from '../../store/useMiez'
import { lang, t } from '../../i18n'
import type { Note } from '../../types'

type PaletteItem = {
  icon: LucideIcon
  title: string
  subtitle: ReactNode
  run: () => void
  focusAfter?: boolean
}

function matchRange(text: string, query: string): [number, number] | null {
  const starts: number[] = []
  const ends: number[] = []
  let normalized = ''

  for (let offset = 0; offset < text.length;) {
    const codePoint = text.codePointAt(offset)
    if (codePoint == null) break
    const character = String.fromCodePoint(codePoint)
    const folded = norm(character)
    normalized += folded
    for (let i = 0; i < folded.length; i++) {
      starts.push(offset)
      ends.push(offset + character.length)
    }
    offset += character.length
  }

  const needle = norm(query)
  const index = normalized.indexOf(needle)
  if (!needle || index < 0) return null
  return [starts[index], ends[index + needle.length - 1]]
}

function Highlight({ text, query }: { text: string; query: string }) {
  const tokens = query.trim().split(/\s+/).filter(Boolean)
  const range = matchRange(text, query) ?? tokens.map(token => matchRange(text, token)).find(Boolean)
  if (!range) return <>{text}</>
  const [start, end] = range
  return <>{text.slice(0, start)}<mark>{text.slice(start, end)}</mark>{text.slice(end)}</>
}

function bodyExcerpt(note: Note, tokens: string[], notebookPath: string): ReactNode {
  const body = plain(note.body)
  if (!tokens.length || norm(note.title).includes(tokens[0])) return notebookPath

  for (const token of tokens) {
    const range = matchRange(body, token)
    if (!range) continue
    const start = Math.max(0, range[0] - 30)
    const end = Math.min(body.length, range[1] + 60)
    return <Highlight text={body.slice(start, end)} query={token} />
  }
  return notebookPath
}

export default function CommandPalette() {
  const notebooks = useMiez(s => s.notebooks)
  const notes = useMiez(s => s.notes)
  const noteId = useMiez(s => s.noteId)
  const mode = useMiez(s => s.mode)
  const theme = useMiez(s => s.theme)
  const paletteOpen = useMiez(s => s.paletteOpen)
  const setPaletteOpen = useMiez(s => s.setPaletteOpen)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const skipReturnFocusRef = useRef(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const db = useMemo(() => ({ notebooks, notes }), [notebooks, notes])
  const tokens = useMemo(() => norm(query.trim()).split(/\s+/).filter(Boolean), [query])
  const candidates = useMemo(() => live(db).sort((a, b) => b.updated - a.updated), [db])
  const recent = tokens.length ? candidates : candidates.slice(0, 5)
  const currentNote = notes.find(note => note.id === noteId)
  const templates = useMemo(() => {
    const nb = notebooks.find(b => ['sabloane', 'templates'].includes(norm(b.name.trim())))
    return nb ? live(db).filter(note => note.nb === nb.id) : []
  }, [db, notebooks])

  const commands = useMemo<PaletteItem[]>(() => [
    {
      icon: CalendarDays,
      title: t.palette.today,
      subtitle: t.palette.dailyNoteSubtitle,
      run: () => {
        // view-ul Inbox întâi, ca o notiță nou creată să ajungă acolo, nu în carnetul curent
        const state = useMiez.getState()
        state.setView('inbox')
        state.openByTitle(dayKey())
      },
      focusAfter: true,
    },
    ...templates.map(tpl => ({
      icon: CopyPlus,
      title: t.palette.fromTemplate(tpl.title || t.list.untitled),
      subtitle: t.palette.templateSubtitle,
      run: () => {
        const state = useMiez.getState()
        // nu crea notița nouă tot în carnetul de șabloane
        if (state.view === `nb:${tpl.nb}`) state.setView('inbox')
        const title = fillTemplate(tpl.title, '')
        const note = state.newNote(title)
        state.updateNote(note.id, { body: fillTemplate(tpl.body, title), tags: [...new Set([...note.tags, ...tpl.tags])] })
      },
      focusAfter: true,
    })),
    {
      icon: Plus,
      title: t.palette.newNote,
      subtitle: t.palette.currentNotebook,
      run: () => {
        useMiez.getState().newNote()
      },
      focusAfter: true,
    },
    {
      icon: FolderPlus,
      title: t.palette.newNotebook,
      subtitle: t.palette.notebookSubtitle,
      run: () => useMiez.getState().addNotebook(null),
      focusAfter: true,
    },
    {
      icon: theme === 'dark' ? Sun : Moon,
      title: t.palette.toggleTheme,
      subtitle: t.palette.themeSubtitle,
      run: () => useMiez.getState().toggleTheme(),
    },
    {
      icon: Code,
      title: mode === 'md' ? t.palette.visualMode : t.palette.markdownMode,
      subtitle: t.palette.editorSubtitle,
      run: () => {
        const state = useMiez.getState()
        if (state.noteId) state.setMode(state.mode === 'md' ? 'visual' : 'md')
      },
    },
    { icon: Network, title: t.palette.graph, subtitle: t.palette.navigationSubtitle, run: () => useMiez.getState().setGraphOpen(true), focusAfter: true },
    { icon: Star, title: t.palette.goToFavorites, subtitle: t.palette.navigationSubtitle, run: () => useMiez.getState().setView('fav') },
    { icon: Inbox, title: t.palette.goToInbox, subtitle: t.palette.navigationSubtitle, run: () => useMiez.getState().setView('inbox') },
    { icon: Trash2, title: t.palette.openTrash, subtitle: t.palette.navigationSubtitle, run: () => useMiez.getState().setView('trash') },
    ...(currentNote && !currentNote.trashed
      ? [{
        icon: Trash2,
        title: t.palette.moveCurrentToTrash,
        subtitle: currentNote.title || t.list.untitled,
        run: () => useMiez.getState().trashNote(currentNote.id),
      }]
      : []),
    ...(currentNote
      ? [{
        icon: FileDown,
        title: t.palette.exportCurrentMarkdown,
        subtitle: currentNote.title || t.list.untitled,
        run: () => downloadText(noteFileName(currentNote), noteToMarkdown(currentNote), 'text/markdown'),
      }]
      : []),
    {
      icon: Download,
      title: t.palette.exportBackup,
      subtitle: t.palette.allNotesAndNotebooks,
      run: () => {
        const now = new Date()
        const state = useMiez.getState()
        downloadText(backupFileName(now), JSON.stringify(makeBackup(state, now), null, 2), 'application/json')
        state.showToast(t.toast.exportDownloaded)
      },
    },
    {
      icon: FileDown,
      title: t.palette.exportAllMarkdown,
      subtitle: t.palette.singleMarkdownFile,
      run: () => {
        const now = new Date()
        const state = useMiez.getState()
        downloadText(allNotesFileName(now), allNotesToMarkdown(state, now), 'text/markdown')
        state.showToast(t.toast.exportDownloaded)
      },
    },
    {
      icon: Upload,
      title: t.palette.importBackup,
      subtitle: t.palette.mergeWithExisting,
      run: () => {
        void (async () => {
          try {
            const text = await pickTextFile('.json,application/json')
            if (text === null) return
            useMiez.getState().importBackup(parseBackup(text))
          } catch (error) {
            useMiez.getState().showToast(error instanceof Error ? error.message : t.palette.importFailed)
          }
        })()
      },
    },
    {
      icon: FileText,
      title: t.palette.importMarkdown,
      subtitle: t.palette.markdownToInbox,
      run: () => {
        void (async () => {
          try {
            const files = await pickFiles('.md,.markdown,text/markdown', true)
            if (!files.length) return
            const now = Date.now()
            const notes = await Promise.all(files.map(async file => markdownToNote(file.name, await file.text(), now)))
            useMiez.getState().importBackup({ notebooks: [], notes })
          } catch (error) {
            useMiez.getState().showToast(error instanceof Error ? error.message : t.palette.importFailed)
          }
        })()
      },
    },
    {
      icon: Languages,
      title: t.lang.switch,
      subtitle: t.palette.languageSubtitle,
      run: () => useMiez.getState().setLang(lang === 'ro' ? 'en' : 'ro'),
    },
  ], [currentNote, mode, templates, theme])

  const noteItems = useMemo<PaletteItem[]>(() => recent
    .filter(note => {
      const haystack = norm(`${note.title} ${note.body} ${note.tags.map(tag => `#${tag}`).join(' ')}`)
      return tokens.every(token => haystack.includes(token))
    })
    .sort((a, b) => {
      const aTitleMatch = norm(a.title).includes(norm(query)) ? 1 : 0
      const bTitleMatch = norm(b.title).includes(norm(query)) ? 1 : 0
      return bTitleMatch - aTitleMatch || b.updated - a.updated
    })
    .slice(0, 8)
    .map(note => ({
      icon: FileText,
      title: note.title || t.list.untitled,
      subtitle: bodyExcerpt(note, tokens, nbPath(db, note.nb).join(' / ')),
      run: () => {
        useMiez.getState().openNote(note.id)
        requestAnimationFrame(() => {
          document.getElementById(note.trashed ? 'trashBtn' : 'titleInput')?.focus()
        })
      },
      focusAfter: true,
    })), [db, query, recent, tokens])

  const createItem = useMemo<PaletteItem | null>(() => {
    if (!tokens.length || findByTitle(db, query.trim())) return null
    return {
      icon: Plus,
      title: t.palette.createNote(query.trim()),
      subtitle: t.palette.newNote,
      run: () => {
        useMiez.getState().newNote(query.trim())
        requestAnimationFrame(() => document.getElementById('titleInput')?.focus())
      },
      focusAfter: true,
    }
  }, [db, query, tokens.length])

  const commandItems = useMemo(
    () => commands.filter(command => tokens.every(token => norm(command.title).includes(token))),
    [commands, tokens],
  )
  const items = useMemo(
    () => [...noteItems, ...(createItem ? [createItem] : []), ...commandItems],
    [commandItems, createItem, noteItems],
  )
  const active = items.length ? activeIndex % items.length : -1

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (paletteOpen && !dialog.open) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.showModal()
      requestAnimationFrame(() => inputRef.current?.focus())
    } else if (!paletteOpen && dialog.open) {
      dialog.close()
    }
  }, [paletteOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen(!dialogRef.current?.open)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [setPaletteOpen])

  const closePalette = () => setPaletteOpen(false)
  const runItem = (index: number) => {
    const item = items[index]
    if (!item) return
    skipReturnFocusRef.current = Boolean(item.focusAfter)
    dialogRef.current?.close()
    setPaletteOpen(false)
    item.run()
  }

  const onClose = () => {
    setPaletteOpen(false)
    setQuery('')
    setActiveIndex(0)
    if (skipReturnFocusRef.current) {
      skipReturnFocusRef.current = false
      return
    }
    const target = returnFocusRef.current
    if (target?.isConnected) target.focus()
    returnFocusRef.current = null
  }

  const renderItem = (item: PaletteItem, index: number) => {
    const Icon = item.icon
    return (
      <li
        key={`${item.title}-${index}`}
        id={`po-${index}`}
        className="pal-item"
        role="option"
        aria-selected={index === active}
        onMouseMove={() => setActiveIndex(index)}
        onClick={() => runItem(index)}
      >
        <Icon className="od-icon" aria-hidden="true" />
        <span className="od-field od-fill">
          <span className="od-truncate"><Highlight text={item.title} query={query} /></span>
          <span className="od-truncate">
            {typeof item.subtitle === 'string'
              ? <Highlight text={item.subtitle} query={query} />
              : item.subtitle}
          </span>
        </span>
      </li>
    )
  }

  return (
    <dialog
      ref={dialogRef}
      className="palette"
      aria-label={t.palette.label}
      onClose={onClose}
      onCancel={event => {
        event.preventDefault()
        closePalette()
      }}
      onClick={event => {
        if (event.target === event.currentTarget) closePalette()
      }}
    >
      <div className="pal-search">
        <Search className="od-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="palResults"
          aria-autocomplete="list"
          aria-label={t.palette.searchLabel}
          placeholder={t.palette.placeholder}
          autoComplete="off"
          value={query}
          onChange={event => {
            setQuery(event.target.value)
            setActiveIndex(0)
          }}
          onKeyDown={event => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActiveIndex(index => items.length ? (index + 1) % items.length : 0)
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActiveIndex(index => items.length ? (index - 1 + items.length) % items.length : 0)
            } else if (event.key === 'Enter') {
              event.preventDefault()
              runItem(active)
            }
          }}
          aria-activedescendant={active >= 0 ? `po-${active}` : undefined}
        />
        <kbd>Esc</kbd>
      </div>
      <ul className="pal-results" id="palResults" role="listbox" aria-label={t.palette.results}>
        <li className="pal-group" role="presentation">{tokens.length ? t.palette.notesGroup : t.palette.recentGroup}</li>
        {noteItems.map((item, index) => renderItem(item, index))}
        {tokens.length > 0 && noteItems.length === 0 && (
          <li className="pal-none" role="presentation">{t.palette.noNoteContains(query.trim())}</li>
        )}
        {createItem && renderItem(createItem, noteItems.length)}
        {commandItems.length > 0 && (
          <>
            <li className="pal-group" role="presentation">{t.palette.commandsGroup}</li>
            {commandItems.map((item, index) => renderItem(item, noteItems.length + (createItem ? 1 : 0) + index))}
          </>
        )}
      </ul>
      <div className="pal-foot">
        <span><kbd>↑</kbd><kbd>↓</kbd> {t.palette.navigate}</span>
        <span><kbd>Enter</kbd> {t.palette.open}</span>
        <span><kbd>Esc</kbd> {t.palette.close}</span>
      </div>
    </dialog>
  )
}
