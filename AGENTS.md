# DocAssistant — Micro SaaS AI Coding Agent Steering Handbook

> Non-negotiable architectural invariants, stack boundaries, and verification gates for AI coding agents working in this repository.

## 1. Product Identity & Monorepo Layout
- **Product:** [Your Product Name / DocAssistant] — AI Knowledge & Document Assistant deployed on a single Cloudflare Worker.
- **Monorepo Layout (created just-in-time as code is added):**
  - `site/` — Static marketing HTML5 + Vanilla CSS tokens
  - `app/` — Lit 3.0 Web Components + TypeScript SPA
  - `worker/` — Single Cloudflare Worker TypeScript API & routing entrypoint
  - `docs/` — Site Spec, App Spec, and Design Tokens

## 2. Single-Worker URL Routing Contract
- `/`, `/pricing`, `/contact`, `/privacy`, `/terms` — Serve static marketing HTML from Worker assets.
- `/app/*` — Serve the Lit TypeScript SPA (apply SPA fallback strictly under `/app/*` only).
- `/api/*` and `/auth/*` — Route to TypeScript Worker API & Google OAuth handlers.

## 3. Lean Tech Stack Invariants & Blacklist
### Approved Stack
- **Runtime:** Single Cloudflare Worker (TypeScript) deployed via Cloudflare Workers Builds (no GitHub Actions YAML).
- **Marketing Site (`site/`):** Semantic HTML5 + Vanilla CSS custom properties (zero CSS frameworks, optimized for SEO & edge speed).
- **App UI (`app/`):** Lit 3.0 native Web Components + Vite + TypeScript with Shadow DOM CSS scoping (no CSS library).
- **API & Auth (`worker/`):** TypeScript handlers + lightweight JS Google-only OAuth + D1 `sessions` (`HttpOnly` cookies; no passwords, no separate IdP).
- **Database (`env.DB`):** Cloudflare D1 using the **Relational Spine + JSON Payload** pattern (`id`, `user_id`, `status`, `created_at`, `payload_json`) with explicit parameterized SQL.
- **AI & Search:** Cloudflare Workers AI (`env.AI`), Cloudflare Vectorize (`env.VECTOR_IDX`), and D1 FTS5.
- **Billing:** Stripe Sandbox (Checkout, Web Crypto webhook signature verification, Customer Portal).

### Strictly Forbidden (Blacklist)
- ❌ NO React, Next.js, Vue, Svelte, or Angular.
- ❌ NO TailwindCSS, Bootstrap, or CSS-in-JS libraries.
- ❌ NO heavy ORMs (Prisma, Drizzle, TypeORM).
- ❌ NO GCP, Cloud Run, Firebase, Firestore, or Go microservices in this repo.
- ❌ NO unapproved npm dependencies without explicit developer confirmation.

## 4. Engineering Standards & Verification Gates
- **Surgical Diffs:** Keep edits focused (<150 lines per edit, <300 lines per file).
- **Strict TypeScript:** `strict: true`, zero `any` types, explicit error handling.
- **Shadow DOM Hygiene:** Keep component styles inside Lit `static styles` using CSS custom properties; avoid inline `style="..."`.
- **Non-Interactive CLI:** Always pass `-y` / non-interactive flags when running shell commands.
- **Verification Gate (run before reporting any task done):**
  - `npm run typecheck` (once `package.json` & `tsconfig.json` are added in Lesson 2)
  - `git status` to verify no secrets (`.dev.vars`) or scratch files are tracked.
