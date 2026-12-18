// worker/src/billing/stripe.ts
export interface StripeErrorBody {
  error?: {
    message?: string;
    type?: string;
    code?: string;
  };
}

export async function stripePostForm<T>(
  secretKey: string,
  apiPath: string,
  params: Record<string, string>,
): Promise<T> {
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured.");
  }

  const body = new URLSearchParams(params);
  const res = await fetch(`https://api.stripe.com${apiPath}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const data = (await res.json()) as T & StripeErrorBody;
  if (!res.ok) {
    const msg = data?.error?.message || `Stripe API error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}
