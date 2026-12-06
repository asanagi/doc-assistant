export interface Env {
  DB: D1Database;
  VECTOR_IDX: VectorizeIndex;
  AI: Ai;
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, service: "doc-assistant", version: "0.1.0" });
    }
    if (url.pathname === "/app" || url.pathname.startsWith("/app/") || url.pathname.startsWith("/auth/")) {
      return new Response("DocAssistant app & auth routes ship in Class 2.", { status: 200 });
    }
    return env.ASSETS.fetch(request);
  },
};
