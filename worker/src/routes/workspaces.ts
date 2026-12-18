// worker/src/routes/workspaces.ts
import type { Env } from "../index";
import type { AuthUser } from "../auth/session";
import { assertWorkspaceQuota } from "../billing/quota";
import {
  createWorkspace,
  deleteWorkspaceOwned,
  listWorkspacesByUser,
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

export async function handleWorkspaceRoutes(
  request: Request,
  env: Env,
  user: AuthUser,
): Promise<Response> {
  const url = new URL(request.url);
  // Remaining path after /api/workspaces, e.g. "" or "/<id>".
  const rest = url.pathname.slice("/api/workspaces".length).replace(/^\//, "");

  if (!rest && request.method === "GET") {
    const workspaces = await listWorkspacesByUser(env, user.id);
    return Response.json({ workspaces });
  }

  if (!rest && request.method === "POST") {
    const body = await readJson(request);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return badRequest("Workspace name is required.");
    const blocked = await assertWorkspaceQuota(env, user);
    if (blocked) return blocked;
    const description = typeof body.description === "string" ? body.description : "";
    const workspace = await createWorkspace(env, user.id, { name, description });
    return Response.json({ workspace }, { status: 201 });
  }

  if (rest && request.method === "DELETE") {
    const deleted = await deleteWorkspaceOwned(env, user.id, rest);
    if (!deleted) return notFound();
    return Response.json({ ok: true });
  }

  return notFound();
}
