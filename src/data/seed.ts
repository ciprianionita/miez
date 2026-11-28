import type { Db, Note } from '../types'
import type { Lang } from '../i18n'

// Datele demo din prototipul OpenDesign, cu textul identic.
const DAY = 864e5
const at = (daysAgo: number, h: number, m: number) => {
  const d = new Date(Date.now() - daysAgo * DAY)
  d.setHours(h, m, 0, 0)
  return Math.min(d.getTime(), Date.now() - 60000 * (5 + daysAgo))
}
const L = (...lines: string[]) => lines.join('\n')

export const seed = (lang: Lang = 'ro'): Db => {
  const data: Db = ({
    notebooks: [
      { id:'personal', name:'Personal', parent:null },
      { id:'calatorii', name:'Călătorii', parent:'personal' },
      { id:'work', name:'Work', parent:null },
      { id:'proiecte', name:'Proiecte', parent:'work' },
      { id:'idei', name:'Idei', parent:null }
    ],
    notes: [
      { id:'n1', title:'Planul pentru proiect', nb:'proiecte', tags:['work','important'], fav:true, pinned:true, trashed:false, created:at(5,9,0), updated:at(0,10,32),
        body:L('## Obiectivul principal','','Construirea unui produs simplu și intuitiv, care să mă ajute să organizez idei, proiecte și informații importante.','','### Următorii pași','','- [x] Definirea funcționalităților','- [ ] Realizarea designului','- [ ] Implementarea editorului','','> „Organizează informația, nu doar notițele.”','','Detaliile despre funcționalități sunt în [[Idei pentru aplicație]].') },
      { id:'n6', title:'Tiptap sau CodeMirror?', nb:'inbox', tags:['ideas'], fav:false, pinned:false, trashed:false, created:at(0,8,40), updated:at(0,8,40),
        body:L('De comparat înainte de [[Planul pentru proiect]]:','','- **Tiptap** pentru rich text','- **CodeMirror** pentru modul Markdown','- Ce se întâmplă cu formatarea la comutare?') },
      { id:'n2', title:'Idei pentru aplicație', nb:'idei', tags:['ideas','work'], fav:false, pinned:false, trashed:false, created:at(9,14,0), updated:at(1,16,20),
        body:L('## Funcționalități și design UI','','Interfață pe trei zone: **navigare**, **listă** și **editor**. Mult spațiu, puțin zgomot vizual.','','- Command palette cu `Ctrl + K`','- Legături între notițe, cum e [[Planul pentru proiect]]','- Comutare între modul vizual și *Markdown*','- Daily notes și șabloane, după MVP','','### Model de date','','```ts','type Note = {','  id: string','  title: string','  notebookId: string','  tags: string[]','  updatedAt: number','}','```') },
      { id:'n5', title:'Ședință săptămânală', nb:'work', tags:['work'], fav:false, pinned:false, trashed:false, created:at(1,11,0), updated:at(1,11,45),
        body:L('## Decizii','','- Editorul pornește de la **Tiptap**','- Salvarea locală se face în IndexedDB','- Sincronizarea vine după MVP','','## De făcut','','- [ ] Prototip pentru command palette','- [x] Teme Light și Dark','','Context: [[Planul pentru proiect]]') },
      { id:'n7', title:'Cadouri de Crăciun', nb:'personal', tags:['personal'], fav:false, pinned:false, trashed:false, created:at(4,19,0), updated:at(3,19,30),
        body:L('- [ ] Mama — o carte de bucate','- [ ] Andrei — căști pentru alergat','- [x] Ana — un caiet cu foi groase') },
      { id:'n3', title:'Cărți de citit', nb:'personal', tags:['personal'], fav:true, pinned:false, trashed:false, created:at(20,9,0), updated:at(6,9,15),
        body:L('Lista mea de lectură pentru iarnă.','','- [x] *Deep Work* — Cal Newport','- [ ] *How to Take Smart Notes* — Sönke Ahrens','- [ ] *Building a Second Brain* — Tiago Forte','- [ ] *Gândire rapidă, gândire lentă* — Daniel Kahneman','','Ce se leagă de Miez merge în [[Idei pentru aplicație]].') },
      { id:'n4', title:'Idei de călătorii', nb:'calatorii', tags:['personal'], fav:false, pinned:false, trashed:false, created:at(30,20,0), updated:at(7,20,5),
        body:L('Locuri de explorat în anul care vine.','','## În țară','','- Transfăgărășan, la început de iulie','- Delta Dunării, cu barca de la Tulcea','- Sighișoara și satele săsești','','## Afară','','1. Lisabona','2. Porto','3. Ljubljana') },
      { id:'n8', title:'Listă veche de cumpărături', nb:'inbox', tags:[], fav:false, pinned:false, trashed:true, created:at(12,18,0), updated:at(10,18,10),
        body:L('- [x] Lapte','- [x] Cafea','- [ ] Pâine') }
    ]
  })

  if (lang === 'ro') return data

  const notebookNames: Record<string, string> = {
    personal: 'Personal',
    calatorii: 'Travel',
    work: 'Work',
    proiecte: 'Projects',
    idei: 'Ideas',
  }
  const englishNotes: Record<string, Pick<Note, 'title' | 'body'>> = {
    n1: {
      title: 'Project plan',
      body: L(
        '## Main objective',
        '',
        'Building a simple and intuitive product to help me organize ideas, projects, and important information.',
        '',
        '### Next steps',
        '',
        '- [x] Define the features',
        '- [ ] Create the design',
        '- [ ] Implement the editor',
        '',
        '> "Organize information, not just notes."',
        '',
        'Feature details are in [[App ideas]].',
      ),
    },
    n6: {
      title: 'Tiptap or CodeMirror?',
      body: L(
        'Compare before [[Project plan]]:',
        '',
        '- **Tiptap** for rich text',
        '- **CodeMirror** for Markdown mode',
        '- What happens to formatting when switching modes?',
      ),
    },
    n2: {
      title: 'App ideas',
      body: L(
        '## Features and UI design',
        '',
        'A three-pane interface: **navigation**, **list**, and **editor**. Plenty of space, little visual noise.',
        '',
        '- Command palette with `Ctrl + K`',
        '- Links between notes, like [[Project plan]]',
        '- Switch between Visual and *Markdown* modes',
        '- Daily notes and templates, after the MVP',
        '',
        '### Data model',
        '',
        '```ts',
        'type Note = {',
        '  id: string',
        '  title: string',
        '  notebookId: string',
        '  tags: string[]',
        '  updatedAt: number',
        '}',
        '```',
      ),
    },
    n5: {
      title: 'Weekly meeting',
      body: L(
        '## Decisions',
        '',
        '- Start with **Tiptap** for the editor',
        '- Local saving uses IndexedDB',
        '- Sync comes after the MVP',
        '',
        '## To do',
        '',
        '- [ ] Prototype the command palette',
        '- [x] Light and Dark themes',
        '',
        'Context: [[Project plan]]',
      ),
    },
    n7: {
      title: 'Christmas gifts',
      body: L(
        '- [ ] Mom — a cookbook',
        '- [ ] Andrei — headphones for running',
        '- [x] Ana — a notebook with thick paper',
      ),
    },
    n3: {
      title: 'Books to read',
      body: L(
        'My winter reading list.',
        '',
        '- [x] *Deep Work* — Cal Newport',
        '- [ ] *How to Take Smart Notes* — Sönke Ahrens',
        '- [ ] *Building a Second Brain* — Tiago Forte',
        '- [ ] *Thinking, Fast and Slow* — Daniel Kahneman',
        '',
        'Anything related to Miez belongs in [[App ideas]].',
      ),
    },
    n4: {
      title: 'Travel ideas',
      body: L(
        'Places to explore in the coming year.',
        '',
        '## In Romania',
        '',
        '- Transfagarasan, in early July',
        '- Danube Delta, by boat from Tulcea',
        '- Sighisoara and the Saxon villages',
        '',
        '## Abroad',
        '',
        '1. Lisbon',
        '2. Porto',
        '3. Ljubljana',
      ),
    },
    n8: {
      title: 'Old shopping list',
      body: L('- [x] Milk', '- [x] Coffee', '- [ ] Bread'),
    },
  }

  return {
    notebooks: data.notebooks.map(notebook => {
      const name = notebookNames[notebook.id]
      if (name === undefined) throw new Error(`Missing English notebook name: ${notebook.id}`)
      return { ...notebook, name }
    }),
    notes: data.notes.map(note => {
      const translation = englishNotes[note.id]
      if (!translation) throw new Error(`Missing English note translation: ${note.id}`)
      return { ...note, ...translation }
    }),
  }
}
