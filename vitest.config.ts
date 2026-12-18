// vitest.config.ts
// Boots the real Worker (worker/src/index.ts) and its local D1 binding inside
// Node via the Cloudflare Workers test runtime — zero cloud calls.
import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      // Reuse the production wrangler.jsonc: same entry, assets routing,
      // D1 binding (doc-assistant-db) and migrations directory.
      wrangler: { configPath: "./wrangler.jsonc" },
      remoteBindings: false,
      miniflare: {
        // Persist the ephemeral local SQLite across the smoke suite and
        // provide a deterministic signing secret for session cookies.
        d1Persist: true,
        bindings: {
          SESSION_SECRET: "vitest-smoke-secret-0123456789abcdef",
          STRIPE_SECRET_KEY: "sk_test_vitest_placeholder",
          STRIPE_PRO_PRICE_ID: "price_vitest_pro_placeholder",
          STRIPE_WEBHOOK_SECRET: "whsec_vitest_secret_placeholder",
        },
      },
    }),
  ],
});
