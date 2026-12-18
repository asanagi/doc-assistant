// worker/src/routes/billing.ts
import type { Env } from "../index";
import type { AuthUser } from "../auth/session";
import { stripePostForm } from "../billing/stripe";
import { verifyStripeSignature } from "../billing/webhook";
import {
  getStripeCustomerId,
  recordWebhookEventIfNew,
  syncCheckoutCompleted,
  syncSubscriptionStatus,
} from "../db/billing";

interface StripeCheckoutSession {
  id: string;
  url: string | null;
}

interface StripeWebhookEvent {
  id?: string;
  type?: string;
  data?: {
    object?: Record<string, unknown>;
  };
}

export async function handleBillingRoutes(
  request: Request,
  env: Env,
  user: AuthUser,
): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/api/billing/checkout" && request.method === "POST") {
    if (!env.STRIPE_PRO_PRICE_ID) {
      return Response.json({ error: "Stripe price not configured." }, { status: 500 });
    }

    const session = await stripePostForm<StripeCheckoutSession>(
      env.STRIPE_SECRET_KEY,
      "/v1/checkout/sessions",
      {
        mode: "subscription",
        "line_items[0][price]": env.STRIPE_PRO_PRICE_ID,
        "line_items[0][quantity]": "1",
        client_reference_id: user.id,
        "metadata[user_id]": user.id,
        customer_email: user.email,
        success_url: `${url.origin}/app?billing=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${url.origin}/app?billing=cancel`,
      },
    );

    if (!session.url) {
      return Response.json({ error: "Stripe did not return a Checkout URL." }, { status: 502 });
    }
    return Response.json({ url: session.url, sessionId: session.id });
  }

  if (url.pathname === "/api/billing/portal" && request.method === "POST") {
    const customerId = await getStripeCustomerId(env, user.id);
    if (!customerId) {
      return Response.json(
        { error: "No active billing customer found. Upgrade to Pro first." },
        { status: 400 },
      );
    }

    const portal = await stripePostForm<{ url: string }>(
      env.STRIPE_SECRET_KEY,
      "/v1/billing_portal/sessions",
      {
        customer: customerId,
        return_url: `${url.origin}/app?billing=portal`,
      },
    );
    return Response.json({ url: portal.url });
  }

  return Response.json({ error: "Not Found" }, { status: 404 });
}

export async function handleStripeWebhook(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return Response.json({ error: "Method Not Allowed" }, { status: 405 });
  }

  const rawBody = await request.text();
  const sigHeader = request.headers.get("stripe-signature");
  const valid = await verifyStripeSignature(rawBody, sigHeader, env.STRIPE_WEBHOOK_SECRET);
  if (!valid) {
    return Response.json({ error: "Invalid Stripe signature" }, { status: 400 });
  }

  let event: StripeWebhookEvent;
  try {
    event = JSON.parse(rawBody) as StripeWebhookEvent;
  } catch {
    return Response.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const eventId = typeof event.id === "string" ? event.id : "";
  const eventType = typeof event.type === "string" ? event.type : "";
  if (!eventId || !eventType) {
    return Response.json({ error: "Missing event id or type" }, { status: 400 });
  }

  const isNew = await recordWebhookEventIfNew(env, eventId, eventType);
  if (!isNew) {
    return Response.json({ received: true, duplicate: true });
  }

  const obj = event.data?.object ?? {};
  if (eventType === "checkout.session.completed") {
    const meta = (obj.metadata as Record<string, unknown> | undefined) ?? {};
    const userId =
      typeof obj.client_reference_id === "string"
        ? obj.client_reference_id
        : typeof meta.user_id === "string"
          ? meta.user_id
          : "";
    if (userId) {
      await syncCheckoutCompleted(env, {
        userId,
        customerId: typeof obj.customer === "string" ? obj.customer : null,
        subscriptionId: typeof obj.subscription === "string" ? obj.subscription : null,
      });
    }
  } else if (
    eventType === "customer.subscription.updated" ||
    eventType === "customer.subscription.deleted"
  ) {
    const customerId = typeof obj.customer === "string" ? obj.customer : "";
    const subscriptionId = typeof obj.id === "string" ? obj.id : "";
    const status =
      eventType === "customer.subscription.deleted"
        ? "canceled"
        : typeof obj.status === "string"
          ? obj.status
          : "inactive";
    const periodUnix = typeof obj.current_period_end === "number" ? obj.current_period_end : null;
    const currentPeriodEnd = periodUnix ? new Date(periodUnix * 1000).toISOString() : null;
    if (customerId && subscriptionId) {
      await syncSubscriptionStatus(env, { customerId, subscriptionId, status, currentPeriodEnd });
    }
  }

  return Response.json({ received: true });
}
