// Shell-ul aplicației: trei panouri (sidebar / listă / editor) într-un grid CSS.
// Pe mobil (≤767px) CSS-ul arată un singur panou, ales de `data-pane`.
import { Fragment, useEffect } from 'react'
import { useMiez } from './store/useMiez'
import Sidebar from './components/sidebar/Sidebar'
import NoteList from './components/list/NoteList'
import Editor from './components/editor/Editor'
import CommandPalette from './components/overlays/CommandPalette'
import Toast from './components/overlays/Toast'
import { t } from './i18n'

export default function App() {
  const pane = useMiez(s => s.pane)
  const theme = useMiez(s => s.theme)
  const lang = useMiez(s => s.lang)
  const ready = useMiez(s => s.ready)

  // Tema stă pe <html data-theme>, ca variabilele CSS să se aplice peste tot (inclusiv dialoguri).
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = t.app.title
  }, [lang])

  return (
    // O singură cheie pe tot arborele: la schimbarea limbii totul se remontează și citește `t` din nou.
    <Fragment key={lang}>
      <div className="app" data-pane={pane}>
        {ready && (
          <>
            <Sidebar />
            <NoteList />
            <Editor />
          </>
        )}
      </div>
      <CommandPalette />
      <Toast />
    </Fragment>
  )
}
