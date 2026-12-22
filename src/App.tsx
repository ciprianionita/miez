// Shell-ul aplicației: trei panouri (sidebar / listă / editor) într-un grid CSS.
// Pe mobil (≤767px) CSS-ul arată un singur panou, ales de `data-pane`.
import { Fragment, Suspense, lazy, useEffect } from 'react'
import { useMiez } from './store/useMiez'
import Sidebar from './components/sidebar/Sidebar'
import NoteList from './components/list/NoteList'
import CommandPalette from './components/overlays/CommandPalette'
import Toast from './components/overlays/Toast'
import { t } from './i18n'

// Tiptap e aproape tot bundle-ul: editorul vine într-un chunk separat, ca primul ecran să se încarce mai repede.
const Editor = lazy(() => import('./components/editor/Editor'))
const Graph = lazy(() => import('./components/overlays/Graph'))

export default function App() {
  const pane = useMiez(s => s.pane)
  const theme = useMiez(s => s.theme)
  const lang = useMiez(s => s.lang)
  const ready = useMiez(s => s.ready)
  const graphOpen = useMiez(s => s.graphOpen)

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
            <Suspense fallback={<section className="pane editor" aria-busy="true" />}>
              <Editor />
            </Suspense>
          </>
        )}
      </div>
      <CommandPalette />
      {graphOpen && <Suspense fallback={null}><Graph /></Suspense>}
      <Toast />
    </Fragment>
  )
}
