// worker/src/db/billing.ts
import type { Env } from "../index";
import { getPlanLimits, type PlanId, type PlanLimits } from "../billing/plans";
import { currentPeriodYm } from "../billing/quota";

export interface BillingSnapshot {
  plan: PlanId;
  status: string;
  currentPeriodEnd: string | null;
  hasCustomer: boolean;
  limits: PlanLimits;
  usage: {
    workspaces: number;
    documents: number;
    aiQueriesUsed: number;
  };
}

export async function recordWebhookEventIfNew(
  env: Env,
  eventId: string,
  eventType: string,
): Promise<boolean> {
  const now = new Date().toISOString();
  const res = await env.DB.prepare(
    "INSERT OR IGNORE INTO stripe_events (event_id, event_type, processed_at) VALUES (?, ?, ?)",
  )
    .bind(eventId, eventType, now)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function syncCheckoutCompleted(
  env: Env,
  input: {
    userId: string;
    customerId: string | null;
    subscriptionId: string | null;
  },
): Promise<void> {
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO subscriptions (user_id, stripe_customer_id, stripe_subscription_id, plan, status, updated_at)
       VALUES (?, ?, ?, 'pro', 'active', ?)
       ON CONFLICT(user_id) DO UPDATE SET
         stripe_customer_id = COALESCE(excluded.stripe_customer_id, subscriptions.stripe_customer_id),
         stripe_subscription_id = COALESCE(excluded.stripe_subscription_id, subscriptions.stripe_subscription_id),
         plan = 'pro',
         status = 'active',
         updated_at = excluded.updated_at`,
    ).bind(input.userId, input.customerId, input.subscriptionId, now),
    env.DB.prepare("UPDATE users SET plan = 'pro' WHERE id = ?").bind(input.userId),
  ]);
}

export async function syncSubscriptionStatus(
  env: Env,
  input: {
    customerId: string;
    subscriptionId: string;
    status: string;
    currentPeriodEnd: string | null;
  },
): Promise<void> {
  const row = await env.DB.prepare(
    "SELECT user_id FROM subscriptions WHERE stripe_customer_id = ?",
  )
    .bind(input.customerId)
    .first<{ user_id: string }>();
  if (!row) return;

  const isPro = input.status === "active" || input.status === "trialing";
  const nextPlan: PlanId = isPro ? "pro" : "free";
  const now = new Date().toISOString();

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE subscriptions
       SET stripe_subscription_id = ?, plan = ?, status = ?, current_period_end = ?, updated_at = ?
       WHERE user_id = ?`,
    ).bind(input.subscriptionId, nextPlan, input.status, input.currentPeriodEnd, now, row.user_id),
    env.DB.prepare("UPDATE users SET plan = ? WHERE id = ?").bind(nextPlan, row.user_id),
  ]);
}

export async function getStripeCustomerId(env: Env, userId: string): Promise<string | null> {
  const row = await env.DB.prepare(
    "SELECT stripe_customer_id FROM subscriptions WHERE user_id = ?",
  )
    .bind(userId)
    .first<{ stripe_customer_id: string | null }>();
  return row?.stripe_customer_id ?? null;
}

export async function getUserBillingSnapshot(env: Env, userId: string): Promise<BillingSnapshot> {
  const periodYm = currentPeriodYm();
  const [userRow, subRow, wsCountRow, docCountRow, aiRow] = await Promise.all([
    env.DB.prepare("SELECT plan FROM users WHERE id = ?")
      .bind(userId)
      .first<{ plan: string }>(),
    env.DB.prepare(
      "SELECT stripe_customer_id, status, current_period_end FROM subscriptions WHERE user_id = ?",
    )
      .bind(userId)
      .first<{ stripe_customer_id: string | null; status: string; current_period_end: string | null }>(),
    env.DB.prepare(
      "SELECT COUNT(*) AS cnt FROM workspaces WHERE user_id = ? AND status = 'active'",
    )
      .bind(userId)
      .first<{ cnt: number }>(),
    env.DB.prepare(
      "SELECT COUNT(*) AS cnt FROM documents WHERE user_id = ? AND status = 'active'",
    )
      .bind(userId)
      .first<{ cnt: number }>(),
    env.DB.prepare(
      "SELECT ai_queries_used FROM usage_ledger WHERE user_id = ? AND period_ym = ?",
    )
      .bind(userId, periodYm)
      .first<{ ai_queries_used: number }>(),
  ]);

  const limits = getPlanLimits(userRow?.plan);
  return {
    plan: limits.id,
    status: subRow?.status ?? (limits.id === "pro" ? "active" : "free"),
    currentPeriodEnd: subRow?.current_period_end ?? null,
    hasCustomer: Boolean(subRow?.stripe_customer_id),
    limits,
    usage: {
      workspaces: Number(wsCountRow?.cnt ?? 0),
      documents: Number(docCountRow?.cnt ?? 0),
      aiQueriesUsed: Number(aiRow?.ai_queries_used ?? 0),
    },
  };
}
