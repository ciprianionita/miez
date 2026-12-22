# Miez — your ideas, in one place

**Miez** (Romanian for *core* or *kernel*: the essence of an idea) is a minimalist, local-first notes app.
It runs entirely in your browser. There is no account, no server and no tracking. Your notes stay on your device. The interface is bilingual (English and Romanian).

## Features

- **Three-pane layout:** navigation, note list and editor. On phones it becomes a step-by-step flow (list → note → back).
- **Rich-text editor with a Markdown mode.** Notes are stored as Markdown, and you can switch between the visual editor
  (headings, bold/italic, lists, checklists, quotes, code blocks) and the raw Markdown source without losing formatting.
- **Linked notes:** type `[[Note title]]` to link notes. Clicking a link opens the note, or creates it if it doesn't exist.
  Each note shows the notes that mention it ("Mentioned in").
- **Link graph:** a map of the notes connected by `[[...]]` links (from the palette); click a node to open the note.
- **Daily note:** the "Today" command opens or creates a note titled with today's date (`YYYY-MM-DD`).
- **Templates:** notes in a notebook named `Templates` (or `Șabloane`) show up in the palette as
  "New note from template". `{{date}}` and `{{title}}` are filled in, and the template's tags are copied.
- **Organization:** nested notebooks (create, rename, move, delete; their notes go to the Inbox), tags, favorites, pinned notes, an Inbox and a Recent view.
  Notes can be sorted by modified date, created date or title.
- **Trash:** deleted notes can be restored, and undoing a deletion is one click away in the toast.
  Permanently deleted notes leave a small tombstone (no content), so the deletion carries over when a backup is imported elsewhere.
- **Direct links:** the URL reflects the current view and note (`#/<view>/<noteId>`), so you can bookmark or reload a note.
- **Sync between tabs:** changes made in one tab show up in the other open tabs.
- **Command palette (`Ctrl K`):** search across titles, content and tags (diacritics-insensitive), plus quick commands.
- **Autosave:** changes are saved locally as you type.
- **Export and backup:**
  - a single note as Markdown;
  - all notes in one readable Markdown file;
  - a full JSON backup that can be imported back. Importing merges with your notes by id and keeps the newer version
    of each note. A note permanently deleted in the backup is deleted here too, unless your copy is newer.
- **Import Markdown files:** pick one or more `.md` files; each becomes a new note in the Inbox.
- **Light and dark themes**, keyboard-friendly, with visible focus states.
- **English and Romanian UI.** The language comes from your browser and can be switched any time from the sidebar or the palette.

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · Zustand · Tiptap 3 (with `@tiptap/markdown`) · Dexie (IndexedDB) ·
lucide-react · Vitest · oxlint

- Notes and notebooks are stored in **IndexedDB** (database `miez`, via Dexie, schema v2). UI preferences (theme, language, sort)
  are stored in `localStorage` (`miez.v1`).
- Other tabs are notified via `BroadcastChannel('miez')` and reload the data.
- The Tiptap editor and the link graph are lazy-loaded, so they stay out of the initial bundle.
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

### Account (optional)

Without keys the app runs fully local and the account button just says so. To enable magic-link sign-in with Supabase:

1. Copy `.env.example` to `.env.local` (git-ignored) and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. In Supabase, add your app URL (e.g. `http://localhost:5173/`) under *Authentication → URL Configuration → Redirect URLs*.

Open the sign-in link in the same browser that requested it (PKCE flow). Notes are not synced yet.

## Project structure

```
src/
  main.tsx, App.tsx      app shell (three panes)
  types.ts               data model
  i18n/                  ro/en dictionaries, current language (t, setLang, locale)
  data/seed.ts           demo notes (ro + en)
  data/db.ts             Dexie tables (v2: tombstones), loading, migration from localStorage, diff-based saving
  store/useMiez.ts       Zustand store: data, UI state and actions
  lib/                   pure functions: filtering, sorting, links and graph, dates and templates,
                         hash routing, text, backup/import, downloads (+ tests)
  components/
    sidebar/ list/ editor/
    overlays/            command palette, link graph, toast
  styles/index.css       design tokens and styles
```
