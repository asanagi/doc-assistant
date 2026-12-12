import { handleAuthRoutes } from "./auth/routes";
import { getAuthUser } from "./auth/session";
import { handleDocumentRoutes } from "./routes/documents";
import { handleWorkspaceRoutes } from "./routes/workspaces";

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  VECTOR_IDX: VectorizeIndex;
  AI: Ai;
  SESSION_SECRET: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, service: "doc-assistant", version: "0.2.2" });
    }

    if (url.pathname.startsWith("/auth/")) {
      return handleAuthRoutes(request, env);
    }

    if (url.pathname === "/api/me") {
      const user = await getAuthUser(request, env);
      if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
      return Response.json({ user });
    }

    if (url.pathname === "/api/workspaces" || url.pathname.startsWith("/api/workspaces/")) {
      const user = await getAuthUser(request, env);
      if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
      return handleWorkspaceRoutes(request, env, user);
    }

    if (url.pathname === "/api/documents" || url.pathname.startsWith("/api/documents/")) {
      const user = await getAuthUser(request, env);
      if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
      return handleDocumentRoutes(request, env, user);
    }

    if (url.pathname.startsWith("/app/assets/")) {
      return env.ASSETS.fetch(request);
    }

    if (url.pathname === "/app" || url.pathname.startsWith("/app/")) {
      const user = await getAuthUser(request, env);
      if (!user) {
        return Response.redirect(new URL("/auth/login", url.origin).toString(), 302);
      }
      const appIndexUrl = new URL("/app/index.html", url.origin);
      const assetRes = await env.ASSETS.fetch(new Request(appIndexUrl, { method: "GET" }));
      const headers = new Headers(assetRes.headers);
      headers.set("Cache-Control", "private, no-store");
      return new Response(assetRes.body, { status: assetRes.status, headers });
    }

    return env.ASSETS.fetch(request);
  },
};
