# DocAssistant — Micro Class 2 · Lesson 2.4 Sample

Authenticated Workspace CRUD, live Lit persistence & offline Worker smoke tests in a single Cloudflare Worker:
- `worker/src/routes/workspaces.ts` (`GET`/`POST`/`DELETE /api/workspaces` — session-derived owner, `400` on blank name, `404` on ownership mismatch)
- `worker/src/routes/documents.ts` (`GET`/`POST`/`DELETE /api/documents` — parent-workspace ownership enforced, server-computed `wordCount`)
- `worker/src/index.ts` (`/api/workspaces*` & `/api/documents*` gated behind `getAuthUser()` → `401`)
- `app/src/app-shell.ts` (live `fetch` CRUD + inline `+ New Workspace` / `+ Add Note` forms, delete buttons, Class 1 Shadow DOM tokens)
- `vitest.config.ts` + `tests/worker.smoke.test.ts` (4 offline Worker smoke tests via `@cloudflare/vitest-pool-workers`)
- `package.json` (`"test": "vitest run"` runs inside `"build"` → Workers Builds PR gate)

## Verify Locally

```bash
npm install
npx wrangler d1 migrations apply doc-assistant-db --local
npm run build          # site + app + typecheck + all 4 smoke tests
npx wrangler dev       # sign in on /app, create workspace & note, F5 to verify D1 persistence
```

See [tests/README.md](tests/README.md) for the suite's expected totals.
