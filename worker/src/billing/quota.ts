// worker/src/billing/quota.ts
import type { Env } from "../index";
import type { AuthUser } from "../auth/session";
import { getPlanLimits } from "./plans";

export function currentPeriodYm(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

export function quotaExceededResponse(input: {
  resource: "workspaces" | "documents" | "ai_queries";
  plan: "free" | "pro";
  used: number;
  limit: number;
}): Response {
  const label =
    input.resource === "workspaces"
      ? "workspaces"
      : input.resource === "documents"
        ? "documents"
        : "monthly AI queries";
  return Response.json(
    {
      error: `${input.plan === "free" ? "Free" : "Pro"} plan limit reached (${input.used}/${input.limit} ${label}). Upgrade to Pro to continue.`,
      code: "QUOTA_EXCEEDED",
      resource: input.resource,
      plan: input.plan,
      used: input.used,
      limit: input.limit,
    },
    { status: 402 },
  );
}

export async function assertWorkspaceQuota(env: Env, user: AuthUser): Promise<Response | null> {
  const limits = getPlanLimits(user.plan);
  if (limits.workspacesMax === null) return null;

  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM workspaces WHERE user_id = ? AND status = 'active'",
  )
    .bind(user.id)
    .first<{ cnt: number }>();
  const used = Number(row?.cnt ?? 0);
  if (used >= limits.workspacesMax) {
    return quotaExceededResponse({
      resource: "workspaces",
      plan: limits.id,
      used,
      limit: limits.workspacesMax,
    });
  }
  return null;
}

export async function assertDocumentQuota(env: Env, user: AuthUser): Promise<Response | null> {
  const limits = getPlanLimits(user.plan);
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM documents WHERE user_id = ? AND status = 'active'",
  )
    .bind(user.id)
    .first<{ cnt: number }>();
  const used = Number(row?.cnt ?? 0);
  if (used >= limits.documentsMax) {
    return quotaExceededResponse({
      resource: "documents",
      plan: limits.id,
      used,
      limit: limits.documentsMax,
    });
  }
  return null;
}

export async function consumeAiCredit(env: Env, user: AuthUser): Promise<Response | null> {
  const limits = getPlanLimits(user.plan);
  const periodYm = currentPeriodYm();
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT OR IGNORE INTO usage_ledger (user_id, period_ym, ai_queries_used, updated_at)
     VALUES (?, ?, 0, ?)`,
  )
    .bind(user.id, periodYm, now)
    .run();

  const updated = await env.DB.prepare(
    `UPDATE usage_ledger
     SET ai_queries_used = ai_queries_used + 1, updated_at = ?
     WHERE user_id = ? AND period_ym = ? AND ai_queries_used < ?`,
  )
    .bind(now, user.id, periodYm, limits.aiQueriesPerMonth)
    .run();

  if ((updated.meta?.changes ?? 0) > 0) return null;

  const row = await env.DB.prepare(
    "SELECT ai_queries_used FROM usage_ledger WHERE user_id = ? AND period_ym = ?",
  )
    .bind(user.id, periodYm)
    .first<{ ai_queries_used: number }>();

  return quotaExceededResponse({
    resource: "ai_queries",
    plan: limits.id,
    used: Number(row?.ai_queries_used ?? limits.aiQueriesPerMonth),
    limit: limits.aiQueriesPerMonth,
  });
}
