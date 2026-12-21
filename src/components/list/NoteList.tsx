import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownUp, Book, Clock, FolderInput, FolderPlus, Inbox, Menu, Pencil, Pin, Plus, Search, Star, Trash2 } from 'lucide-react'
import { nbById, nbPath, notesFor, sorted, viewTitle } from '../../lib/notes'
import { notebookOptions } from '../notebookOptions'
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
  const renamingNb = useMiez(s => s.renamingNb)
  const setRenamingNb = useMiez(s => s.setRenamingNb)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const db = useMemo(() => ({ notebooks, notes }), [notebooks, notes])
  const list = useMemo(() => sorted(notesFor(db, view), sort, view), [db, sort, view])
  const title = viewTitle(db, view)
  const notebook = view.startsWith('nb:') ? nbById(db, view.slice(3)) : undefined
  const renaming = !!notebook && renamingNb === notebook.id

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (confirmOpen && !dialog.open) dialog.showModal()
    if (!confirmOpen && dialog.open) dialog.close()
  }, [confirmOpen])

  const finishRename = (value: string | null) => {
    if (notebook && value !== null) useMiez.getState().renameNotebook(notebook.id, value)
    setRenamingNb(null)
  }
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
            {renaming ? (
              <input
                id="listTitle"
                className="list-title list-title-input"
                aria-label={t.list.notebookName}
                defaultValue={notebook.name}
                autoFocus
                onFocus={event => event.target.select()}
                onBlur={event => finishRename(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                  if (event.key === 'Escape') { event.preventDefault(); finishRename(null) }
                }}
              />
            ) : <h1 className="list-title od-truncate" id="listTitle">{title}</h1>}
            <span className="list-count">{countLabel(list.length)}</span>
          </div>
          <button type="button" className={notebook ? 'icon-btn' : 'icon-btn mobile-only'} aria-label={t.list.newNote} title={t.list.newNote} onClick={createNote}>
            <Plus className="od-icon" aria-hidden="true" />
          </button>
        </div>
        {notebook && (
          <div className="nb-actions od-row">
            <button type="button" className="icon-btn" aria-label={t.list.renameNotebook} title={t.list.renameNotebook} onClick={() => setRenamingNb(notebook.id)}>
              <Pencil className="od-icon" aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" aria-label={t.list.newSubNotebook} title={t.list.newSubNotebook} onClick={() => useMiez.getState().addNotebook(notebook.id)}>
              <FolderPlus className="od-icon" aria-hidden="true" />
            </button>
            <label className="sort" title={t.list.moveNotebook}>
              <FolderInput className="od-icon" aria-hidden="true" />
              <span className="sr-only">{t.list.moveNotebook}</span>
              <select value={notebook.parent ?? ''} onChange={event => useMiez.getState().moveNotebook(notebook.id, event.target.value || null)}>
                <option value="">{t.nav.rootNotebook}</option>
                {notebookOptions(db, null, 0, notebook.id)}
              </select>
            </label>
            <span className="od-fill" />
            <button type="button" className="icon-btn" aria-label={t.list.deleteNotebook} title={t.list.deleteNotebook} onClick={() => setConfirmOpen(true)}>
              <Trash2 className="od-icon" aria-hidden="true" />
            </button>
          </div>
        )}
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
      <dialog
        ref={dialogRef}
        className="confirm"
        aria-labelledby="nbConfirmTitle"
        aria-describedby="nbConfirmMsg"
        onCancel={event => { event.preventDefault(); setConfirmOpen(false) }}
        onClose={() => setConfirmOpen(false)}
      >
        <h2 id="nbConfirmTitle">{t.list.deleteNotebookTitle}</h2>
        <p id="nbConfirmMsg">{notebook ? t.list.deleteNotebookMessage(notebook.name, list.length) : ''}</p>
        <div className="actions">
          <button className="btn btn-ghost" type="button" onClick={() => setConfirmOpen(false)}>{t.list.cancel}</button>
          <button className="btn btn-danger" type="button" onClick={() => {
            if (notebook) useMiez.getState().deleteNotebook(notebook.id)
            setConfirmOpen(false)
          }}>{t.list.delete}</button>
        </div>
      </dialog>
    </section>
  )
}
