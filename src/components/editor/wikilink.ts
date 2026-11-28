import { Extension } from '@tiptap/react'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { useMiez } from '../../store/useMiez'

export const Wikilink = Extension.create({
  name: 'wikilinkDecoration',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const decorations: Decoration[] = []
            state.doc.descendants((node, pos) => {
              if (!node.isText || !node.text || node.marks.some(mark => mark.type.name === 'code')) return
              if (state.doc.resolve(pos).parent.type.name === 'codeBlock') return
              const pattern = /\[\[([^\]]+)\]\]/g
              for (const match of node.text.matchAll(pattern)) {
                const title = match[1]?.trim()
                if (!title || match.index === undefined) continue
                const from = pos + match.index
                decorations.push(Decoration.inline(from, from + match[0].length, {
                  class: 'wikilink',
                  'data-wikilink': 'true',
                  'data-title': title,
                }))
              }
            })
            return DecorationSet.create(state.doc, decorations)
          },
          handleClick(_view, _pos, event) {
            if (!(event.target instanceof Element)) return false
            const target = event.target.closest<HTMLElement>('[data-wikilink]')
            if (!target) return false
            const title = target.dataset.title || target.textContent?.replace(/^\[\[|\]\]$/g, '') || ''
            if (title) useMiez.getState().openByTitle(title)
            return Boolean(title)
          },
        },
      }),
    ]
  },
})
