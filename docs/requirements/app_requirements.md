# Application Specification — DocAssistant (`/app/*`)

> Defines the authenticated workspace UI inside `app/`. Visual tokens inherit from `../design/web_design.md`. Zero CSS libraries.

## 1. Shell Layout & Navigation Contract
- **Root Component:** `<app-shell>` mounted inside `app/index.html`.
- **Desktop (`>= 768px`):** Fixed 260px dark-slate left sidebar (`--color-nav-bg`) + top workspace header (`56px`) + fluid main content surface (`--color-bg-subtle` / `--color-bg-base`).
- **Mobile (`< 768px`):** Hamburger toggle button (`aria-expanded`) in top bar slides the workspace sidebar drawer over the main canvas and dismisses on backdrop click or `Escape`.

## 2. Core Views & Interactive State
- **Sidebar:** Brand lockup (`/brand/brandmark.svg`), **Workspaces** list with active selection indicator, `+ New Workspace` trigger, and bottom user/session footer (placeholder until Lesson 2.2 Password Auth).
- **Main Canvas:** Active workspace title bar, `+ Add Note` button, searchable document list cards, and a clean reader/preview panel showing document body and metadata tags.
- **Navigation Sync:** Clicking a workspace updates the URL under `/app/workspaces/<id>` via `history.pushState` and responds to `popstate`.

## 3. Architectural Boundaries
- All component styles live inside Lit `static styles = css\`...\`` consuming `:root` tokens (`--color-primary`, `--color-accent`, `--color-border`, `--radius-md`, `--font-sans`, `--font-mono`).
- Zero inline `style="..."` attributes and zero external CSS frameworks.
