import type { ReactElement } from 'react'
import { children } from '../lib/notes'
import type { Db } from '../types'

/** <option>-urile arborelui de carnete, indentate; `skip` scoate un carnet împreună cu sub-carnetele lui. */
export function notebookOptions(db: Db, parent: string | null = null, depth = 0, skip?: string): ReactElement[] {
  return children(db, parent).filter(b => b.id !== skip).flatMap(notebook => [
    <option value={notebook.id} key={notebook.id}>{'— '.repeat(depth)}{notebook.name}</option>,
    ...notebookOptions(db, notebook.id, depth + 1, skip),
  ])
}
