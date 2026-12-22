import { Suspense, lazy, useMemo, useState } from 'react'
import { Book, ChevronRight, Clock, Download, FileText, Folder, Inbox, Moon, Plus, Star, Sun, Trash2 } from 'lucide-react'
import { allNotesFileName, allNotesToMarkdown } from '../../lib/backup'
import { configured as authConfigured } from '../../lib/auth'
import { downloadText } from '../../lib/download'
import { t } from '../../i18n'
import { allTags, children, descIds, live } from '../../lib/notes'
import { useMiez } from '../../store/useMiez'
import type { View } from '../../types'

const Account = lazy(() => import('../overlays/Account'))

export default function Sidebar() {
  const notebooks = useMiez(s => s.notebooks)
  const notes = useMiez(s => s.notes)
  const view = useMiez(s => s.view)
  const collapsed = useMiez(s => s.collapsed)
  const theme = useMiez(s => s.theme)
  const lang = useMiez(s => s.lang)
  const newNote = useMiez(s => s.newNote)
  const setView = useMiez(s => s.setView)
  const setPane = useMiez(s => s.setPane)
  const toggleCollapsed = useMiez(s => s.toggleCollapsed)
  const toggleTheme = useMiez(s => s.toggleTheme)
  const setLang = useMiez(s => s.setLang)
  const showToast = useMiez(s => s.showToast)
  const addNotebook = useMiez(s => s.addNotebook)
  const account = useMiez(s => s.account)
  const [accountOpen, setAccountOpen] = useState(false)

  const db = useMemo(() => ({ notebooks, notes }), [notebooks, notes])
  const activeNotes = useMemo(() => live(db), [db])
  const tags = useMemo(() => allTags(db), [db])
  const trashCount = notes.filter(note => note.trashed && !note.deleted).length
  const notebookCounts = useMemo(
    () => new Map(notebooks.map(notebook => [
      notebook.id,
      activeNotes.filter(note => descIds(db, notebook.id).includes(note.nb)).length,
    ])),
    [activeNotes, db, notebooks],
  )

  const navigate = (nextView: View) => {
    setView(nextView)
    setPane('list')
  }

  const navButton = (target: View, icon: React.ReactNode, label: string, count?: number) => (
    <button
      type="button"
      className="nav-item"
      data-view={target}
      aria-current={view === target ? 'true' : 'false'}
      onClick={() => navigate(target)}
    >
      {icon}
      <span className="od-fill od-truncate">{label}</span>
      {count != null && <span className="count">{count}</span>}
    </button>
  )

  const renderTree = (parent: string | null, depth: number): React.ReactNode => (
    <>
      {children(db, parent).map(notebook => {
        const kids = children(db, notebook.id)
        const isOpen = !collapsed.includes(notebook.id)
        const Icon = kids.length ? Folder : Book
        return (
          <li key={notebook.id}>
            <div className="nav-row" style={{ paddingLeft: depth * 16 }}>
              {kids.length ? (
                <button
                  type="button"
                  className="tree-toggle"
                  aria-expanded={isOpen}
                  aria-label={isOpen ? t.nav.collapse(notebook.name) : t.nav.expand(notebook.name)}
                  onClick={() => toggleCollapsed(notebook.id)}
                >
                  <ChevronRight className="od-icon" aria-hidden="true" />
                </button>
              ) : <span className="tree-gap" />}
              {navButton(
                `nb:${notebook.id}`,
                <Icon className="od-icon" aria-hidden="true" />,
                notebook.name,
                notebookCounts.get(notebook.id) ?? 0,
              )}
            </div>
            {kids.length > 0 && isOpen && <ul>{renderTree(notebook.id, depth + 1)}</ul>}
          </li>
        )
      })}
    </>
  )

  return (
    <aside className="pane sidebar" aria-label={t.sidebar.navigation}>
      <div className="brand">
        <div className="logo">
          <span className="logo-mark" aria-hidden="true">m<b>.</b></span>
          <div className="od-field">
            <span className="logo-name">miez</span>
            <span className="logo-sub">{t.sidebar.personalWorkspace}</span>
          </div>
        </div>
        <button type="button" className="btn btn-primary new-note" onClick={() => newNote()}>
          <Plus className="od-icon" aria-hidden="true" />
          {t.sidebar.newNote}
        </button>
      </div>

      <nav className="nav od-scroll" aria-label={t.sidebar.workspaceAndNotebooks}>
        <p className="nav-label">{t.nav.workspace}</p>
        <ul>
          <li>{navButton('inbox', <Inbox className="od-icon" aria-hidden="true" />, t.nav.inbox, activeNotes.filter(note => note.nb === 'inbox').length)}</li>
          <li>{navButton('all', <FileText className="od-icon" aria-hidden="true" />, t.nav.all, activeNotes.length)}</li>
          <li>{navButton('fav', <Star className="od-icon" aria-hidden="true" />, t.nav.fav, activeNotes.filter(note => note.fav).length)}</li>
          <li>{navButton('recent', <Clock className="od-icon" aria-hidden="true" />, t.nav.recent)}</li>
        </ul>

        <div className="nav-label-row">
          <p className="nav-label">{t.nav.notebooks}</p>
          <button type="button" className="icon-btn" aria-label={t.nav.newNotebook} title={t.nav.newNotebook} onClick={() => addNotebook(null)}>
            <Plus className="od-icon" aria-hidden="true" />
          </button>
        </div>
        <ul>{renderTree(null, 0)}</ul>

        <p className="nav-label">{t.nav.tags}</p>
        <ul>
          {tags.length
            ? tags.map(([tag, count]) => (
              <li key={tag}>
                {navButton(`tag:${tag}`, <span className="tag-dot" aria-hidden="true">#</span>, tag, count)}
              </li>
            ))
            : <li className="nav-item" style={{ color: 'var(--muted)' }}>{t.nav.noTags}</li>}
        </ul>
        <ul style={{ marginTop: 'var(--s4)' }}>
          <li>{navButton('trash', <Trash2 className="od-icon" aria-hidden="true" />, t.nav.trash, trashCount || undefined)}</li>
        </ul>
      </nav>

      <div className="side-foot">
        <button
          type="button"
          className="account"
          onClick={() => (authConfigured ? setAccountOpen(true) : showToast(t.sidebar.savedToast))}
        >
          <span className="avatar" aria-hidden="true">{account?.[0]?.toUpperCase() ?? 'M'}</span>
          <span className="od-field od-fill">
            <span>{account ?? t.sidebar.account}</span>
            <span>{t.sidebar.savedLocally}</span>
          </span>
        </button>
        <button
          type="button"
          className="icon-btn lang-btn"
          aria-label={t.lang.switch}
          title={t.lang.switch}
          onClick={() => setLang(lang === 'ro' ? 'en' : 'ro')}
        >
          {t.lang.current}
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={t.sidebar.exportAll}
          title={t.sidebar.exportAll}
          onClick={() => {
            const now = new Date()
            const state = useMiez.getState()
            downloadText(allNotesFileName(now), allNotesToMarkdown(state, now), 'text/markdown')
            state.showToast(t.toast.exportDownloaded)
          }}
        >
          <Download className="od-icon" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={theme === 'dark' ? t.sidebar.themeLight : t.sidebar.themeDark}
          title={theme === 'dark' ? t.sidebar.themeLight : t.sidebar.themeDark}
          onClick={toggleTheme}
        >
          {theme === 'dark'
            ? <Sun className="od-icon" aria-hidden="true" />
            : <Moon className="od-icon" aria-hidden="true" />}
        </button>
      </div>
      {accountOpen && <Suspense fallback={null}><Account onClose={() => setAccountOpen(false)} /></Suspense>}
    </aside>
  )
}
