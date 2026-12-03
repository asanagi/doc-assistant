export interface Env {
  DB: D1Database;
  VECTOR_IDX: VectorizeIndex;
  AI: Ai;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, service: "doc-assistant" });
    }
    return new Response("DocAssistant Worker Ready", { status: 200 });
  },
};
