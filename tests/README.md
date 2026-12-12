# Lesson 2.4 — Offline Worker Smoke Suite

Run from the sample root (the suite is wired into `npm run build` via `"test": "vitest run"`):

```bash
npm install
npm test
```

Requires a Cloudflare login (`wrangler` resolves the account for the AI/Vectorize
binding declarations at startup; the tests themselves never call the cloud — D1
runs against local SQLite with `d1Persist`).

## Coverage

| File | Tests | What it asserts |
| --- | --- | --- |
| `worker.smoke.test.ts` | 4 | 1) `GET /api/health` → `200` `{ ok: true, service: "doc-assistant" }` · 2) unauthenticated `GET /app` → `302` to `/auth/login`, and `GET /api/workspaces` + `GET /api/documents` → `401` · 3) User A round-trip: register → `POST /api/workspaces` (`Compliance Policies`, `201`), blank name → `400`, list `1` workspace, `POST /api/documents` computes `wordCount: 4`, list `1` note, `DELETE` note → list `0` · 4) User B isolation: `DELETE` / list docs / create note on User A's workspace id → all `404` |

## Expected totals

- **Test Files:** 1 passed (1)
- **Tests:** 4 passed (4)
- Typical duration: < 5 s (migrations `0001_auth.sql` + `0002_core_spine.sql` are
  applied inside `beforeAll` via `?raw` imports — no `wrangler d1 migrations apply` needed).
