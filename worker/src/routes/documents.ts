// worker/src/routes/documents.ts
import type { Env } from "../index";
import type { AuthUser } from "../auth/session";
import { assertDocumentQuota } from "../billing/quota";
import {
  createDocumentOwned,
  deleteDocumentOwned,
  listDocumentsByWorkspace,
} from "../db/queries";

function notFound(): Response {
  return Response.json({ error: "Not Found" }, { status: 404 });
}

function badRequest(message: string): Response {
  return Response.json({ error: message }, { status: 400 });
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  return (await request.json().catch(() => ({}))) as Record<string, unknown>;
}

export async function handleDocumentRoutes(
  request: Request,
  env: Env,
  user: AuthUser,
): Promise<Response> {
  const url = new URL(request.url);
  // Remaining path after /api/documents, e.g. "" or "/<id>".
  const rest = url.pathname.slice("/api/documents".length).replace(/^\//, "");

  if (!rest && request.method === "GET") {
    const workspaceId = url.searchParams.get("workspaceId") ?? "";
    if (!workspaceId) return badRequest("workspaceId query parameter is required.");
    // Notes live inside an owned workspace only: a foreign workspace id is
    // indistinguishable from a missing one, so the parent check returns 404.
    const parentOwned = await env.DB.prepare(
      "SELECT id FROM workspaces WHERE id = ? AND user_id = ? AND status = 'active'",
    )
      .bind(workspaceId, user.id)
      .first<{ id: string }>();
    if (!parentOwned) return notFound();
    const documents = await listDocumentsByWorkspace(env, user.id, workspaceId);
    return Response.json({ documents });
  }

  if (!rest && request.method === "POST") {
    const body = await readJson(request);
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const noteBody = typeof body.body === "string" ? body.body : "";
    if (!workspaceId || !title) return badRequest("workspaceId and title are required.");
    const blocked = await assertDocumentQuota(env, user);
    if (blocked) return blocked;
    const document = await createDocumentOwned(env, user.id, workspaceId, {
      title,
      body: noteBody,
      docType: "note",
    });
    if (!document) return notFound();
    return Response.json({ document }, { status: 201 });
  }

  if (rest && request.method === "DELETE") {
    const deleted = await deleteDocumentOwned(env, user.id, rest);
    if (!deleted) return notFound();
    return Response.json({ ok: true });
  }

  return notFound();
}
