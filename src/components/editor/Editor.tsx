import { cloneElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bold,
  ChevronRight,
  CloudCheck,
  Code,
  Download,
  FileText,
  Heading,
  Italic,
  Link,
  List,
  ListOrdered,
  Plus,
  Pin,
  Quote,
  RotateCcw,
  SquareCheck,
  Star,
  Trash2,
  Undo2,
  Redo2,
  X,
  type LucideProps,
} from 'lucide-react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { backlinks, children, nbPath } from '../../lib/notes'
import { edited, rel } from '../../lib/dates'
import { noteFileName, noteToMarkdown } from '../../lib/backup'
import { downloadText } from '../../lib/download'
import { plain, unescapeWikilinks, wordLabel } from '../../lib/text'
import type { Db, Mode, Note } from '../../types'
import { useCurrentNote, useMiez } from '../../store/useMiez'
import { t } from '../../i18n'
import { Wikilink } from './wikilink'
import './editor.css'

type PendingSave = { id: string; title: string; body: string }

export default function Editor() {
  const note = useCurrentNote()
  const notes = useMiez(s => s.notes)
  const notebooks = useMiez(s => s.notebooks)
  const mode = useMiez(s => s.mode)
  const saving = useMiez(s => s.saving)
  const setMode = useMiez(s => s.setMode)
  const setPane = useMiez(s => s.setPane)
  const newNote = useMiez(s => s.newNote)
  const showToast = useMiez(s => s.showToast)
  const noteId = note?.id
  const rev = useMiez(s => s.rev)
  const noteTrashed = note?.trashed
  const db = useMemo(() => ({ notes, notebooks }), [notes, notebooks])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<PendingSave | null>(null)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const markdownRef = useRef<HTMLTextAreaElement>(null)
  const tagInputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const commitPending = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const save = pending.current
    pending.current = null
    if (!save) return
    useMiez.getState().updateNote(save.id, { title: save.title, body: save.body })
    useMiez.getState().setSaving(false)
  }, [])

  const queueSave = (value: PendingSave) => {
    pending.current = value
    useMiez.getState().setSaving(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(commitPending, 450)
  }

  const editor = useEditor({
    extensions: [
      StarterKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      Markdown,
      Wikilink,
    ],
    content: '',
    contentType: 'markdown',
    editable: false,
    editorProps: {
      attributes: {
        class: 'prose',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': t.editor.contentLabel,
        spellcheck: 'true',
        'data-ph': t.editor.placeholder,
      },
    },
    onUpdate: ({ editor: current }) => {
      const activeNote = useMiez.getState().notes.find(item => item.id === useMiez.getState().noteId)
      if (!activeNote || activeNote.trashed) return
      const body = unescapeWikilinks(current.getMarkdown()).trimEnd()
      const lastBody = pending.current?.id === activeNote.id ? pending.current.body : activeNote.body
      if (body === lastBody) return // nicio schimbare reală (ex. normalizare Tiptap) → nu atingem `updated`
      queueSave({
        id: activeNote.id,
        title: pending.current?.id === activeNote.id ? pending.current.title : titleRef.current?.value ?? activeNote.title,
        body,
      })
      current.view.dom.classList.toggle('is-empty', current.isEmpty)
    },
    onCreate: ({ editor: current }) => {
      current.view.dom.classList.toggle('is-empty', current.isEmpty)
    },
  })

  useLayoutEffect(() => {
    if (!editor || !noteId) {
      if (editor) editor.setEditable(false, false)
      return
    }

    const activeNote = useMiez.getState().notes.find(item => item.id === noteId)
    if (!activeNote) return
    pending.current = null
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    editor.commands.setContent(activeNote.body, { contentType: 'markdown', emitUpdate: false })
    // al doilea argument: fără eveniment `update`, altfel deschiderea notiței ar declanșa autosave
    editor.setEditable(!activeNote.trashed, false)
    editor.view.dom.classList.toggle('is-empty', editor.isEmpty)
    if (scrollRef.current) scrollRef.current.scrollTop = 0

    return () => commitPending()
  }, [editor, noteId, noteTrashed, mode, rev, commitPending])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (confirmOpen && !dialog.open) dialog.showModal()
    if (!confirmOpen && dialog.open) dialog.close()
  }, [confirmOpen])

  useEffect(() => () => commitPending(), [commitPending])

  const toggleMode = (next: Mode) => {
    if (next === mode || !note) return
    commitPending()
    setMode(next)
  }

  const updateCurrent = (patch: Partial<Omit<Note, 'id'>>) => {
    if (!note) return
    useMiez.getState().updateNote(note.id, patch)
  }

  const setTitle = (value: string) => {
    if (!note) return
    const title = value.replace(/\n/g, ' ')
    queueSave({ id: note.id, title, body: pending.current?.id === note.id ? pending.current.body : note.body })
  }

  const setBody = (body: string) => {
    if (!note) return
    queueSave({ id: note.id, title: pending.current?.id === note.id ? pending.current.title : titleRef.current?.value ?? note.title, body })
  }

  const addTag = () => {
    if (!note || note.trashed) return
    const tag = (tagInputRef.current?.value ?? '').trim().replace(/^#/, '').toLowerCase()
    if (tag && !note.tags.includes(tag)) updateCurrent({ tags: [...note.tags, tag] })
    if (tagInputRef.current) tagInputRef.current.value = ''
  }

  const removeTag = (tag: string) => {
    if (!note) return
    updateCurrent({ tags: note.tags.filter(value => value !== tag) })
  }

  const format = (command: string) => {
    if (!editor || !note || note.trashed) return
    switch (command) {
      case 'undo': editor.chain().focus().undo().run(); break
      case 'redo': editor.chain().focus().redo().run(); break
      case 'h2': editor.chain().focus().toggleHeading({ level: 2 }).run(); break
      case 'bold': editor.chain().focus().toggleBold().run(); break
      case 'italic': editor.chain().focus().toggleItalic().run(); break
      case 'ul': editor.chain().focus().toggleBulletList().run(); break
      case 'ol': editor.chain().focus().toggleOrderedList().run(); break
      case 'task': editor.chain().focus().toggleTaskList().run(); break
      case 'quote': editor.chain().focus().toggleBlockquote().run(); break
      case 'code': editor.chain().focus().toggleCodeBlock().run(); break
      case 'link': {
        const { from, to, empty } = editor.state.selection
        const selected = empty ? '' : editor.state.doc.textBetween(from, to, ' ').trim()
        if (!selected) {
          showToast(t.editor.linkSelectionRequired)
          return
        }
        editor.chain().focus().insertContent({ type: 'text', text: `[[${selected}]]` }).run()
        break
      }
    }
  }

  const crumbs = note ? nbPath(db, note.nb) : []
  const refs = note ? backlinks(db, note) : []
  const wordCount = note ? wordLabel(plain(note.body).split(' ').filter(Boolean).length) : ''
  const trash = note?.trashed ?? false

  return (
    <section className="pane editor" aria-label={t.editor.label}>
      <header className="ed-bar">
        <button className="icon-btn mobile-only" type="button" aria-label={t.editor.backToList} onClick={() => { commitPending(); setPane('list') }}>
          <ArrowLeft className="od-icon" aria-hidden="true" />
        </button>
        <nav className="crumbs od-fill" aria-label={t.editor.noteLocation}>
          {crumbs.map((crumb, index) => (
            <span className="crumb-part" key={`${crumb}-${index}`}>
              {index > 0 && <ChevronRight className="od-icon" aria-hidden="true" />}
              <span>{crumb}</span>
            </span>
          ))}
        </nav>
        <span className="grow" />
        <div className="seg" role="group" aria-label={t.editor.mode}>
          <button type="button" data-mode="visual" aria-pressed={mode === 'visual'} disabled={!note} onClick={() => toggleMode('visual')}>
            <span className="long">{t.editor.visual}</span><span className="short">{t.editor.visual}</span>
          </button>
          <button type="button" data-mode="md" aria-pressed={mode === 'md'} disabled={!note} onClick={() => toggleMode('md')}>
            <span className="long">{t.editor.markdown}</span><span className="short">{t.editor.markdownShort}</span>
          </button>
        </div>
        <button className="icon-btn" type="button" aria-pressed={note?.pinned ?? false} aria-label={note?.pinned ? t.editor.unpin : t.editor.pin} disabled={!note || trash} onClick={() => {
          if (!note) return
          const pinned = !note.pinned
          updateCurrent({ pinned })
          showToast(pinned ? t.editor.pinnedToast : t.editor.unpinnedToast)
        }}>
          <Pin className="od-icon" aria-hidden="true" />
        </button>
        <button className="icon-btn" type="button" aria-pressed={note?.fav ?? false} aria-label={note?.fav ? t.editor.removeFavorite : t.editor.addFavorite} disabled={!note || trash} onClick={() => {
          if (!note) return
          const fav = !note.fav
          updateCurrent({ fav })
          showToast(fav ? t.editor.favoriteAddedToast : t.editor.favoriteRemovedToast)
        }}>
          <Star className="od-icon" aria-hidden="true" />
        </button>
        <button className="icon-btn" type="button" aria-label={t.editor.exportMarkdown} title={t.editor.exportMarkdown} disabled={!note} onClick={() => {
          if (!note) return
          commitPending()
          const current = useMiez.getState().notes.find(item => item.id === note.id)
          if (current) downloadText(noteFileName(current), noteToMarkdown(current), 'text/markdown')
        }}>
          <Download className="od-icon" aria-hidden="true" />
        </button>
        <button className="icon-btn" type="button" aria-label={t.editor.moveToTrash} disabled={!note || trash} onClick={() => {
          if (!note) return
          commitPending()
          useMiez.getState().trashNote(note.id)
        }}>
          <Trash2 className="od-icon" aria-hidden="true" />
        </button>
      </header>

      <div className="toolbar" role="toolbar" aria-label={t.editor.toolbar} hidden={!note || trash || mode === 'md'}>
        <ToolbarButton command="undo" label={t.editor.undo} onAction={format}><Undo2 /></ToolbarButton>
        <ToolbarButton command="redo" label={t.editor.redo} onAction={format}><Redo2 /></ToolbarButton>
        <span className="div" aria-hidden="true" />
        <ToolbarButton command="h2" label={t.editor.heading} onAction={format}><Heading /></ToolbarButton>
        <ToolbarButton command="bold" label={t.editor.bold} onAction={format}><Bold /></ToolbarButton>
        <ToolbarButton command="italic" label={t.editor.italic} onAction={format}><Italic /></ToolbarButton>
        <span className="div" aria-hidden="true" />
        <ToolbarButton command="ul" label={t.editor.bulletList} onAction={format}><List /></ToolbarButton>
        <ToolbarButton command="ol" label={t.editor.orderedList} onAction={format}><ListOrdered /></ToolbarButton>
        <ToolbarButton command="task" label={t.editor.checklist} onAction={format}><SquareCheck /></ToolbarButton>
        <span className="div" aria-hidden="true" />
        <ToolbarButton command="quote" label={t.editor.quote} onAction={format}><Quote /></ToolbarButton>
        <ToolbarButton command="code" label={t.editor.codeBlock} onAction={format}><Code /></ToolbarButton>
        <ToolbarButton command="link" label={t.editor.linkSelected} onAction={format}><Link /></ToolbarButton>
        <span className="hint">{t.editor.wikilinkHint} <b>[[{t.editor.wikilinkExample}]]</b> {t.editor.wikilinkHintEnd}</span>
      </div>

      <div className="od-scroll ed-scroll" ref={scrollRef}>
        {trash && (
          <div className="trash-banner">
            <Trash2 className="od-icon" aria-hidden="true" />
            <p>{t.editor.trashBanner}</p>
            <button className="btn btn-ghost" type="button" onClick={() => { if (note) useMiez.getState().restoreNote(note.id) }}>
              <RotateCcw className="od-icon" aria-hidden="true" />{t.editor.restore}
            </button>
            <button className="btn btn-danger" type="button" onClick={() => setConfirmOpen(true)}>{t.editor.deletePermanently}</button>
          </div>
        )}
        {note ? (
          <article className="doc">
            <textarea
              ref={titleRef}
              key={`${note.id}:${rev}`}
              id="titleInput"
              className="title-input"
              rows={1}
              aria-label={t.editor.title}
              placeholder={t.list.untitled}
              defaultValue={note.title}
              readOnly={trash}
              onChange={event => setTitle(event.target.value)}
              onKeyDown={event => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                if (mode === 'md') markdownRef.current?.focus()
                else editor?.view.dom.focus()
              }}
            />
            <div className="meta-row od-cluster">
              <span className="od-nowrap">{edited(note.updated)}</span>
              <span aria-hidden="true">·</span>
              <label htmlFor="nbSelect">{t.editor.notebook}</label>
              <select id="nbSelect" value={note.nb} disabled={trash} onChange={event => {
                const nextNb = event.target.value
                updateCurrent({ nb: nextNb })
                showToast(t.editor.movedToNotebookToast(nbPath(db, nextNb).join(' / ')))
              }}>
                <option value="inbox">{t.nav.inbox}</option>
                {renderNotebookOptions(db, null, 0)}
              </select>
            </div>
            <div className="tags-row od-cluster">
              <label htmlFor="tagInput">{t.editor.tags}</label>
              {note.tags.map(tag => (
                <span className="chip" key={tag}>
                  {tag}
                  {!trash && <button type="button" aria-label={t.editor.removeTag(tag)} onClick={() => removeTag(tag)}><X className="od-icon" aria-hidden="true" /></button>}
                </span>
              ))}
              {!trash && (
                <input
                  ref={tagInputRef}
                  key={`${note.id}:${rev}`}
                  id="tagInput"
                  className="tag-input"
                  type="text"
                  placeholder={t.editor.addTag}
                  autoComplete="off"
                  enterKeyHint="done"
                  onKeyDown={event => {
                    if ((event.key === 'Enter' || event.key === ',') && event.currentTarget.value.trim()) {
                      event.preventDefault()
                      addTag()
                    } else if (event.key === 'Backspace' && !event.currentTarget.value && note.tags.length) {
                      removeTag(note.tags[note.tags.length - 1])
                    }
                  }}
                />
              )}
            </div>
            <div className="divider" role="presentation" />
            {mode === 'visual' ? (
              <EditorContent editor={editor} />
            ) : (
              <textarea
                ref={markdownRef}
                key={`${note.id}:${rev}`}
                className="md-area"
                aria-label={t.editor.markdownSource}
                spellCheck={false}
                defaultValue={note.body}
                readOnly={trash}
                onChange={event => setBody(event.target.value)}
              />
            )}
            <section className="backlinks" aria-labelledby="blTitle">
              <h2 id="blTitle">{t.editor.backlinks}</h2>
              <ul>
                {refs.map(ref => <li key={ref.id}>
                  <button className="bl-item" type="button" onClick={() => useMiez.getState().openNote(ref.id)}>
                    <FileText className="od-icon" aria-hidden="true" />
                    <span className="od-field od-fill">
                      <span className="od-truncate">{ref.title || t.list.untitled}</span>
                      <span className="od-truncate">{nbPath(db, ref.nb).join(' / ')} · {rel(ref.updated)}</span>
                    </span>
                    <ArrowRight className="od-icon" aria-hidden="true" />
                  </button>
                </li>)}
              </ul>
              {!refs.length && (
                <p className="bl-empty">
                  {t.editor.backlinksEmptyBefore}
                  <code>[[{note.title || t.editor.wikilinkExample}]]</code>
                  {t.editor.backlinksEmptyAfter}
                </p>
              )}
            </section>
          </article>
        ) : (
          <div className="ed-empty">
            <div className="empty">
              <FileText className="od-icon" aria-hidden="true" />
              <h2>{t.editor.noNoteOpen}</h2>
              <p>{t.editor.chooseOrCreate}</p>
              <button className="btn btn-primary" type="button" onClick={() => newNote()}>
                <Plus className="od-icon" aria-hidden="true" />{t.editor.newNote}
              </button>
            </div>
          </div>
        )}
      </div>

      <footer className="ed-foot">
        <span className="save-status" data-state={saving ? 'saving' : 'saved'} role="status">
          <CloudCheck className="od-icon" aria-hidden="true" />
          <span>{saving ? t.editor.saving : t.editor.saved}</span>
        </span>
        <span className="od-fill" />
        <span className="od-nowrap">{wordCount}</span>
        <span className="badge"><Code className="od-icon" aria-hidden="true" />{t.editor.markdownActive}</span>
      </footer>

      <dialog
        ref={dialogRef}
        className="confirm"
        aria-labelledby="confirmTitle"
        aria-describedby="confirmMsg"
        onCancel={event => { event.preventDefault(); setConfirmOpen(false) }}
        onClose={() => setConfirmOpen(false)}
      >
        <h2 id="confirmTitle">{t.editor.deleteDialogTitle}</h2>
        <p id="confirmMsg">{note ? t.editor.deleteDialogMessage(note.title || t.list.untitled) : ''}</p>
        <div className="actions">
          <button className="btn btn-ghost" type="button" onClick={() => setConfirmOpen(false)}>{t.editor.cancel}</button>
          <button className="btn btn-danger" type="button" onClick={() => {
            if (note) useMiez.getState().deleteNote(note.id)
            setConfirmOpen(false)
          }}>{t.editor.deletePermanently}</button>
        </div>
      </dialog>
    </section>
  )
}

function ToolbarButton({
  command,
  label,
  onAction,
  children,
}: {
  command: string
  label: string
  onAction: (command: string) => void
  children: ReactElement<LucideProps>
}) {
  return (
    <button className="icon-btn" type="button" aria-label={label} data-cmd={command} onMouseDown={event => event.preventDefault()} onClick={() => onAction(command)}>
      {cloneElement(children, { className: 'od-icon', 'aria-hidden': true })}
    </button>
  )
}

function renderNotebookOptions(db: Db, parent: string | null, depth: number): ReactElement[] {
  return children(db, parent).flatMap(notebook => [
    <option value={notebook.id} key={notebook.id}>{'— '.repeat(depth)}{notebook.name}</option>,
    ...renderNotebookOptions(db, notebook.id, depth + 1),
  ])
}
