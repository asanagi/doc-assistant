// worker/src/auth/session.ts
import type { Env } from "../index";
import { buildCookie, parseCookies, signValue, verifySignedValue } from "./cookies";

export const SESSION_COOKIE = "da_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  plan: string;
}

export async function createSessionCookie(
  userId: string,
  env: Env,
  isHttps: boolean,
): Promise<string> {
  const sessionId = crypto.randomUUID();
  const now = new Date().toISOString();
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;

  await env.DB.prepare(
    "INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
  )
    .bind(sessionId, userId, expiresAt, now)
    .run();

  const signed = await signValue(sessionId, env.SESSION_SECRET);
  return buildCookie(SESSION_COOKIE, signed, SESSION_TTL_SECONDS, isHttps);
}

export async function getAuthUser(request: Request, env: Env): Promise<AuthUser | null> {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const rawToken = cookies[SESSION_COOKIE];
  if (!rawToken) return null;

  const sessionId = await verifySignedValue(rawToken, env.SESSION_SECRET);
  if (!sessionId) return null;

  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.plan
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > ?`,
  )
    .bind(sessionId, Date.now())
    .first<AuthUser>();

  return row ?? null;
}

export async function clearSession(request: Request, env: Env, isHttps: boolean): Promise<string> {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const rawToken = cookies[SESSION_COOKIE];
  if (rawToken) {
    const sessionId = await verifySignedValue(rawToken, env.SESSION_SECRET);
    if (sessionId) {
      await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run();
    }
  }
  return buildCookie(SESSION_COOKIE, "", 0, isHttps);
}
