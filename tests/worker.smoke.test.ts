// tests/worker.smoke.test.ts
// Offline Worker smoke tests via @cloudflare/vitest-pool-workers: the real
// worker/src/index.ts (with auth + workspace/document routes) and the D1
// binding boot locally inside the Workers runtime — zero cloud calls.
import { beforeAll, describe, expect, it } from "vitest";
import { SELF, env } from "cloudflare:test";
import authSql from "../migrations/0001_auth.sql?raw";
import spineSql from "../migrations/0002_core_spine.sql?raw";

const BASE = "http://localhost";

function sqlStatements(raw: string): string[] {
  return raw
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

async function json(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>;
}

function cookieOf(res: Response): string {
  return (res.headers.get("Set-Cookie") ?? "").split(";")[0];
}

async function register(email: string, name: string): Promise<string> {
  const res = await SELF.fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, name, password: "smoke-test-password" }),
  });
  expect(res.status).toBe(201);
  return cookieOf(res);
}

beforeAll(async () => {
  // Local D1 starts empty: apply the lesson migrations (both are idempotent
  // CREATE IF NOT EXISTS scripts) exactly as `wrangler d1 migrations apply`.
  const stmts = [...sqlStatements(authSql), ...sqlStatements(spineSql)].map((sql) =>
    env.DB.prepare(sql),
  );
  await env.DB.batch(stmts);
});

describe("worker smoke", () => {
  it("serves /api/health without auth", async () => {
    const res = await SELF.fetch(`${BASE}/api/health`);
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.ok).toBe(true);
    expect(body.service).toBe("doc-assistant");
  });

  it("redirects unauthenticated /app and guards CRUD APIs with 401", async () => {
    const appRes = await SELF.fetch(new Request(`${BASE}/app`, { redirect: "manual" }));
    expect(appRes.status).toBe(302);
    expect(appRes.headers.get("Location")).toContain("/auth/login");

    const wsRes = await SELF.fetch(`${BASE}/api/workspaces`);
    expect(wsRes.status).toBe(401);

    const docRes = await SELF.fetch(`${BASE}/api/documents?workspaceId=any`);
    expect(docRes.status).toBe(401);
  });

  it("runs a full workspace & note round-trip for User A", async () => {
    const cookieA = await register("alice@example.com", "Alice Rivera");

    const createRes = await SELF.fetch(`${BASE}/api/workspaces`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ name: "Compliance Policies" }),
    });
    expect(createRes.status).toBe(201);
    const workspace = (await json(createRes)).workspace as { id: string; payload: { name: string } };
    expect(workspace.payload.name).toBe("Compliance Policies");

    const emptyName = await SELF.fetch(`${BASE}/api/workspaces`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ name: "   " }),
    });
    expect(emptyName.status).toBe(400);

    const listRes = await SELF.fetch(`${BASE}/api/workspaces`, {
      headers: { Cookie: cookieA },
    });
    expect(listRes.status).toBe(200);
    const workspaces = (await json(listRes)).workspaces as unknown[];
    expect(workspaces).toHaveLength(1);

    const noteRes = await SELF.fetch(`${BASE}/api/documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        workspaceId: workspace.id,
        title: "Vendor Review",
        body: "review third party processors",
      }),
    });
    expect(noteRes.status).toBe(201);
    const note = (await json(noteRes)).document as {
      id: string;
      payload: { wordCount: number };
    };
    expect(note.payload.wordCount).toBe(4);

    const docsRes = await SELF.fetch(`${BASE}/api/documents?workspaceId=${workspace.id}`, {
      headers: { Cookie: cookieA },
    });
    const docs = (await json(docsRes)).documents as unknown[];
    expect(docs).toHaveLength(1);

    const delRes = await SELF.fetch(`${BASE}/api/documents/${note.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });
    expect(delRes.status).toBe(200);
    const afterDelete = await SELF.fetch(`${BASE}/api/documents?workspaceId=${workspace.id}`, {
      headers: { Cookie: cookieA },
    });
    expect((await json(afterDelete)).documents).toHaveLength(0);
  });

  it("returns 404 for User B touching User A's records", async () => {
    const cookieA = cookieOf(
      await SELF.fetch(`${BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@example.com", password: "smoke-test-password" }),
      }),
    );
    const wsRes = await SELF.fetch(`${BASE}/api/workspaces`, { headers: { Cookie: cookieA } });
    const workspaces = (await json(wsRes)).workspaces as { id: string }[];
    const foreignId = workspaces[0].id;

    const cookieB = await register("bob@example.com", "Bob Lee");

    const deleteForeign = await SELF.fetch(`${BASE}/api/workspaces/${foreignId}`, {
      method: "DELETE",
      headers: { Cookie: cookieB },
    });
    expect(deleteForeign.status).toBe(404);

    const listForeignDocs = await SELF.fetch(`${BASE}/api/documents?workspaceId=${foreignId}`, {
      headers: { Cookie: cookieB },
    });
    expect(listForeignDocs.status).toBe(404);

    const createForeignNote = await SELF.fetch(`${BASE}/api/documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ workspaceId: foreignId, title: "Leak attempt", body: "no" }),
    });
    expect(createForeignNote.status).toBe(404);
  });
});
