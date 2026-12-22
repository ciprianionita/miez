// Graful legăturilor [[...]] în SVG, fără bibliotecă. Se încarcă lazy din App.tsx, doar când e deschis.
import { useEffect, useMemo, useRef } from 'react'
import { layout, linkGraph } from '../../lib/links'
import { useMiez } from '../../store/useMiez'
import { t } from '../../i18n'

const SIZE = 600

export default function Graph() {
  const notes = useMiez(s => s.notes)
  const notebooks = useMiez(s => s.notebooks)
  const noteId = useMiez(s => s.noteId)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { nodes, edges } = useMemo(() => linkGraph({ notes, notebooks }), [notes, notebooks])
  const pos = useMemo(() => layout(nodes.map(n => n.id), edges, SIZE), [nodes, edges])

  useEffect(() => { dialogRef.current?.showModal() }, [])

  const close = () => useMiez.getState().setGraphOpen(false)
  const open = (id: string) => {
    useMiez.getState().openNote(id)
    close()
  }

  return (
    <dialog ref={dialogRef} className="graph" aria-labelledby="graphTitle"
      onCancel={event => { event.preventDefault(); close() }} onClose={close}>
      <header className="graph-head">
        <h2 id="graphTitle">{t.graph.title}</h2>
        <button className="btn btn-ghost" type="button" onClick={close}>{t.graph.close}</button>
      </header>
      {nodes.length ? (
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="group" aria-labelledby="graphTitle">
          {edges.map(([a, b]) => {
            const pa = pos.get(a)!, pb = pos.get(b)!
            return <line key={a + '\n' + b} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} />
          })}
          {nodes.map(n => {
            const p = pos.get(n.id)!
            const title = n.title || t.list.untitled
            return (
              <g key={n.id} className="graph-node" role="button" tabIndex={0} aria-label={title}
                aria-current={n.id === noteId || undefined} transform={`translate(${p.x} ${p.y})`}
                onClick={() => open(n.id)}
                onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(n.id) } }}>
                <circle r={7} />
                <text y={-12} textAnchor="middle">{title}</text>
              </g>
            )
          })}
        </svg>
      ) : <p className="graph-empty">{t.graph.empty}</p>}
    </dialog>
  )
}
