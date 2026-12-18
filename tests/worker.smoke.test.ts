// tests/worker.smoke.test.ts
// Offline Worker smoke tests via @cloudflare/vitest-pool-workers: the real
// worker/src/index.ts (with auth + workspace/document routes) and the D1
// binding boot locally inside the Workers runtime — zero cloud calls.
import { beforeAll, describe, expect, it } from "vitest";
import { SELF, env } from "cloudflare:test";
import authSql from "../migrations/0001_auth.sql?raw";
import spineSql from "../migrations/0002_core_spine.sql?raw";
import billingSql from "../migrations/0003_billing.sql?raw";
import usageLedgerSql from "../migrations/0004_usage_ledger.sql?raw";
import { consumeAiCredit } from "../worker/src/billing/quota";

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
  // Local D1 starts empty: apply the lesson migrations (all are idempotent
  // CREATE IF NOT EXISTS scripts) exactly as `wrangler d1 migrations apply`.
  const stmts = [
    ...sqlStatements(authSql),
    ...sqlStatements(spineSql),
    ...sqlStatements(billingSql),
    ...sqlStatements(usageLedgerSql),
  ].map((sql) => env.DB.prepare(sql));
  await env.DB.batch(stmts);
});

async function signStripePayload(rawBody: string, secret: string, tsSec: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${tsSec}.${rawBody}`),
  );
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `t=${tsSec},v1=${hex}`;
}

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

    const checkoutRes = await SELF.fetch(`${BASE}/api/billing/checkout`, { method: "POST" });
    expect(checkoutRes.status).toBe(401);

    const portalRes = await SELF.fetch(`${BASE}/api/billing/portal`, { method: "POST" });
    expect(portalRes.status).toBe(401);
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

  it("verifies Stripe-Signature with Web Crypto and syncs users.plan idempotently", async () => {
    const cookieA = cookieOf(
      await SELF.fetch(`${BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@example.com", password: "smoke-test-password" }),
      }),
    );
    const meBefore = await json(await SELF.fetch(`${BASE}/api/me`, { headers: { Cookie: cookieA } }));
    const userA = meBefore.user as { id: string; plan: string };
    expect(userA.plan).toBe("free");

    const badRes = await SELF.fetch(`${BASE}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Stripe-Signature": "t=1700000000,v1=deadbeef" },
      body: JSON.stringify({ id: "evt_bad", type: "checkout.session.completed" }),
    });
    expect(badRes.status).toBe(400);

    const payload = JSON.stringify({
      id: "evt_checkout_1",
      type: "checkout.session.completed",
      data: {
        object: {
          client_reference_id: userA.id,
          customer: "cus_test_alice",
          subscription: "sub_test_alice",
        },
      },
    });
    const ts = Math.floor(Date.now() / 1000);
    const sig = await signStripePayload(payload, "whsec_vitest_secret_placeholder", ts);

    const okRes = await SELF.fetch(`${BASE}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Stripe-Signature": sig },
      body: payload,
    });
    expect(okRes.status).toBe(200);
    expect((await json(okRes)).received).toBe(true);

    const meAfter = await json(await SELF.fetch(`${BASE}/api/me`, { headers: { Cookie: cookieA } }));
    expect((meAfter.user as { plan: string }).plan).toBe("pro");
    const billingAfter = meAfter.billing as {
      plan: string;
      hasCustomer: boolean;
      usage: { workspaces: number; documents: number };
    };
    expect(billingAfter.plan).toBe("pro");
    expect(billingAfter.hasCustomer).toBe(true);
    expect(billingAfter.usage.workspaces).toBe(1);

    const cookieB = cookieOf(
      await SELF.fetch(`${BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "bob@example.com", password: "smoke-test-password" }),
      }),
    );
    const noCustPortal = await SELF.fetch(`${BASE}/api/billing/portal`, {
      method: "POST",
      headers: { Cookie: cookieB },
    });
    expect(noCustPortal.status).toBe(400);

    const dupRes = await SELF.fetch(`${BASE}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Stripe-Signature": sig },
      body: payload,
    });
    expect(dupRes.status).toBe(200);
    expect((await json(dupRes)).duplicate).toBe(true);
  });

  it("enforces Free plan 402 quotas on workspaces & AI credits, then unlocks after Pro upgrade", async () => {
    const cookieC = await register("charlie@example.com", "Charlie");
    const meC = await json(await SELF.fetch(`${BASE}/api/me`, { headers: { Cookie: cookieC } }));
    const userC = meC.user as { id: string; email: string; name: string; plan: "free" | "pro" };

    // Free allows 1 active workspace; 2nd returns 402 QUOTA_EXCEEDED
    const ws1 = await SELF.fetch(`${BASE}/api/workspaces`, {
      method: "POST",
      headers: { Cookie: cookieC, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Charlie WS 1" }),
    });
    expect(ws1.status).toBe(201);

    const ws2Blocked = await SELF.fetch(`${BASE}/api/workspaces`, {
      method: "POST",
      headers: { Cookie: cookieC, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Charlie WS 2" }),
    });
    expect(ws2Blocked.status).toBe(402);
    const ws2Body = await json(ws2Blocked);
    expect(ws2Body.code).toBe("QUOTA_EXCEEDED");
    expect(ws2Body.resource).toBe("workspaces");

    // Free allows 25 monthly AI credits; 26th returns 402 QUOTA_EXCEEDED
    for (let i = 0; i < 25; i++) {
      const res = await consumeAiCredit(env, userC);
      expect(res).toBeNull();
    }
    const credit26 = await consumeAiCredit(env, userC);
    expect(credit26).not.toBeNull();
    expect(credit26?.status).toBe(402);
    const creditBody = await json(credit26!);
    expect(creditBody.code).toBe("QUOTA_EXCEEDED");
    expect(creditBody.resource).toBe("ai_queries");

    // Signed webhook upgrades Charlie to Pro -> 2nd workspace succeeds (201)
    const upgradePayload = JSON.stringify({
      id: "evt_checkout_charlie",
      type: "checkout.session.completed",
      data: {
        object: {
          client_reference_id: userC.id,
          customer: "cus_test_charlie",
          subscription: "sub_test_charlie",
        },
      },
    });
    const ts = Math.floor(Date.now() / 1000);
    const sig = await signStripePayload(upgradePayload, "whsec_vitest_secret_placeholder", ts);
    const hookRes = await SELF.fetch(`${BASE}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Stripe-Signature": sig },
      body: upgradePayload,
    });
    expect(hookRes.status).toBe(200);

    const ws2Pro = await SELF.fetch(`${BASE}/api/workspaces`, {
      method: "POST",
      headers: { Cookie: cookieC, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Charlie WS 2" }),
    });
    expect(ws2Pro.status).toBe(201);
  });
});
