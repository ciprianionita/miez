import { useMemo } from 'react'
import { ArrowDownUp, Book, Clock, Inbox, Menu, Pin, Plus, Search, Star, Trash2 } from 'lucide-react'
import { nbPath, notesFor, sorted, viewTitle } from '../../lib/notes'
import { rel } from '../../lib/dates'
import { countLabel, plain } from '../../lib/text'
import { t } from '../../i18n'
import { useMiez } from '../../store/useMiez'
import type { View } from '../../types'

export default function NoteList() {
  const notebooks = useMiez(s => s.notebooks)
  const notes = useMiez(s => s.notes)
  const view = useMiez(s => s.view)
  const noteId = useMiez(s => s.noteId)
  const sort = useMiez(s => s.sort)
  const setSort = useMiez(s => s.setSort)
  const setPane = useMiez(s => s.setPane)
  const openNote = useMiez(s => s.openNote)
  const newNote = useMiez(s => s.newNote)
  const setPaletteOpen = useMiez(s => s.setPaletteOpen)

  const db = useMemo(() => ({ notebooks, notes }), [notebooks, notes])
  const list = useMemo(() => sorted(notesFor(db, view), sort, view), [db, sort, view])
  const title = viewTitle(db, view)
  const empty: Partial<Record<View, { icon: typeof Trash2; title: string; description: string }>> = {
    trash: { icon: Trash2, title: t.list.trashEmptyTitle, description: t.list.trashEmptyDescription },
    fav: { icon: Star, title: t.list.favEmptyTitle, description: t.list.favEmptyDescription },
    inbox: { icon: Inbox, title: t.list.inboxEmptyTitle, description: t.list.inboxEmptyDescription },
    recent: { icon: Clock, title: t.list.recentEmptyTitle, description: t.list.recentEmptyDescription },
  }
  const emptyView = empty[view]
  const EmptyIcon = emptyView?.icon ?? Book
  const emptyTitle = emptyView?.title ?? (view.startsWith('tag:') ? t.list.noResults : t.list.notebookEmpty)
  const emptyDescription = emptyView?.description ?? (
    view.startsWith('tag:') ? t.list.noNotesWithTag : t.list.createFirstNote
  )

  const createNote = () => { newNote() }

  return (
    <section className="pane list" aria-labelledby="listTitle">
      <header className="list-head">
        <div className="list-top od-row">
          <button type="button" className="icon-btn mobile-only" aria-label={t.list.openNavigation} onClick={() => setPane('nav')}>
            <Menu className="od-icon" aria-hidden="true" />
          </button>
          <div className="od-field od-fill">
            <h1 className="list-title od-truncate" id="listTitle">{title}</h1>
            <span className="list-count">{countLabel(list.length)}</span>
          </div>
          <button type="button" className="icon-btn mobile-only" aria-label={t.list.newNote} onClick={createNote}>
            <Plus className="od-icon" aria-hidden="true" />
          </button>
        </div>
        <button type="button" className="search-trigger" onClick={() => setPaletteOpen(true)}>
          <Search className="od-icon" aria-hidden="true" />
          <span>{t.list.searchCommands}</span>
          <kbd>Ctrl K</kbd>
        </button>
        <label className="sort">
          <ArrowDownUp className="od-icon" aria-hidden="true" />
          {t.list.sort}
          <select value={sort} onChange={event => setSort(event.target.value as typeof sort)}>
            <option value="updated">{t.list.sortUpdated}</option>
            <option value="created">{t.list.sortCreated}</option>
            <option value="title">{t.list.sortTitle}</option>
          </select>
        </label>
      </header>

      <div className="od-scroll">
        <ul className="notes" aria-label={t.list.notes}>
          {list.map(note => (
            <li key={note.id}>
              <button
                type="button"
                className="note-item"
                aria-current={note.id === noteId ? 'true' : 'false'}
                onClick={() => openNote(note.id)}
              >
                <span className="ni-head">
                  <span className="ni-title od-truncate od-fill">{note.title || t.list.untitled}</span>
                  {note.pinned && view !== 'trash' && (
                    <>
                      <Pin className="od-icon pin" aria-hidden="true" />
                      <span className="sr-only">{t.list.pinned}</span>
                    </>
                  )}
                  {note.fav && (
                    <>
                      <Star className="od-icon star" aria-hidden="true" />
                      <span className="sr-only">{t.list.favorite}</span>
                    </>
                  )}
                </span>
                <span className="ni-prev od-clamp-2">{(plain(note.body) || t.list.emptyNote).slice(0, 180)}</span>
                <span className="ni-meta">
                  <span className="od-nowrap">{rel(note.updated)}</span>
                  <span className="sep" aria-hidden="true">·</span>
                  <span className="ni-nb od-truncate">{nbPath(db, note.nb).join(' / ')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        {list.length === 0 && (
          <div className="empty">
            <EmptyIcon className="od-icon" aria-hidden="true" />
            <h2>{emptyTitle}</h2>
            <p>{emptyDescription}</p>
            {view !== 'trash' && (
              <button type="button" className="btn btn-primary" onClick={createNote}>
                <Plus className="od-icon" aria-hidden="true" />
                {t.list.newNote}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
