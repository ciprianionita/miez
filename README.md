# Miez — your ideas, in one place

**Miez** (Romanian for *core* or *kernel*: the essence of an idea) is a minimalist, local-first notes app.
It runs entirely in your browser. There is no account, no server and no tracking. Your notes stay on your device. The interface is bilingual (English and Romanian).

## Features

- **Three-pane layout:** navigation, note list and editor. On phones it becomes a step-by-step flow (list → note → back).
- **Rich-text editor with a Markdown mode.** Notes are stored as Markdown, and you can switch between the visual editor
  (headings, bold/italic, lists, checklists, quotes, code blocks) and the raw Markdown source without losing formatting.
- **Linked notes:** type `[[Note title]]` to link notes. Clicking a link opens the note, or creates it if it doesn't exist.
  Each note shows the notes that mention it ("Mentioned in").
- **Organization:** nested notebooks, tags, favorites, pinned notes, an Inbox and a Recent view.
  Notes can be sorted by modified date, created date or title.
- **Trash:** deleted notes can be restored, and undoing a deletion is one click away in the toast.
- **Command palette (`Ctrl K`):** search across titles, content and tags (diacritics-insensitive), plus quick commands.
- **Autosave:** changes are saved locally as you type.
- **Export and backup:**
  - a single note as Markdown;
  - all notes in one readable Markdown file;
  - a full JSON backup that can be imported back. Importing merges with your notes by id and keeps the newer version
    of each note, so it never deletes anything.
- **Light and dark themes**, keyboard-friendly, with visible focus states.
- **English and Romanian UI.** The language comes from your browser and can be switched any time from the sidebar or the palette.

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · Zustand · Tiptap 3 (with `@tiptap/markdown`) · Dexie (IndexedDB) ·
lucide-react · Vitest · oxlint

- Notes and notebooks are stored in **IndexedDB** (database `miez`, via Dexie). UI preferences (theme, language, sort)
  are stored in `localStorage` (`miez.v1`).
- Translations use a small typed dictionary (`src/i18n/`): a missing English key is a TypeScript error.

## Getting started

Requires a recent Node.js (20.19+ or 22+) and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev         # dev server at http://localhost:5173
pnpm build       # production build in dist/
pnpm typecheck   # TypeScript check
pnpm lint        # oxlint
pnpm test        # Vitest unit tests
```

On first launch the app creates a few demo notes, in English or Romanian depending on your browser language.
To start over, delete the `miez` IndexedDB database in DevTools (Application → IndexedDB).

## Project structure

```
src/
  main.tsx, App.tsx      app shell (three panes)
  types.ts               data model
  i18n/                  ro/en dictionaries, current language (t, setLang, locale)
  data/seed.ts           demo notes (ro + en)
  data/db.ts             Dexie tables, loading, migration from localStorage, diff-based saving
  store/useMiez.ts       Zustand store: data, UI state and actions
  lib/                   pure functions: filtering, sorting, backlinks, dates, text, backup (+ tests)
  components/
    sidebar/ list/ editor/ overlays/
  styles/index.css       design tokens and styles
```
