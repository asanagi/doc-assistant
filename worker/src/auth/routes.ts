// worker/src/auth/routes.ts
import type { Env } from "../index";
import { hashPassword, verifyPassword } from "./password";
import { clearSession, createSessionCookie } from "./session";

function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function renderAuthHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign In — DocAssistant</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <style>
    :root {
      --color-primary: hsl(224, 64%, 33%);
      --color-primary-hover: hsl(224, 64%, 26%);
      --color-accent: hsl(175, 84%, 32%);
      --color-nav-bg: hsl(222, 47%, 11%);
      --color-bg-base: hsl(0, 0%, 100%);
      --color-bg-subtle: hsl(210, 40%, 98%);
      --color-text-main: hsl(222, 47%, 11%);
      --color-text-muted: hsl(215, 19%, 35%);
      --color-border: hsl(214, 32%, 85%);
      --font-sans: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: var(--font-sans);
      color: var(--color-text-main);
      background: var(--color-bg-subtle);
      display: grid;
      place-items: center;
      padding: 24px;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: var(--color-bg-base);
      border: 1px solid var(--color-border);
      border-radius: 12px;
      padding: 28px;
      box-shadow: 0 8px 28px hsla(222, 47%, 11%, 0.08);
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--color-text-main);
      font-weight: 700;
      font-size: 18px;
      margin-bottom: 20px;
    }
    .brand img { width: 28px; height: 28px; }
    .tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      padding: 4px;
      background: var(--color-bg-subtle);
      border: 1px solid var(--color-border);
      border-radius: 8px;
      margin-bottom: 20px;
    }
    .tab-btn {
      border: none;
      border-radius: 6px;
      padding: 9px 12px;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      color: var(--color-text-muted);
      background: transparent;
    }
    .tab-btn.active {
      background: var(--color-bg-base);
      color: var(--color-primary);
      box-shadow: 0 1px 3px hsla(222, 47%, 11%, 0.12);
    }
    label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 6px;
    }
    input {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--color-border);
      border-radius: 8px;
      font: inherit;
      font-size: 14px;
      margin-bottom: 14px;
    }
    input:focus {
      outline: 2px solid hsla(224, 64%, 33%, 0.2);
      border-color: var(--color-primary);
    }
    .submit-btn {
      width: 100%;
      border: none;
      border-radius: 8px;
      padding: 11px 16px;
      background: var(--color-primary);
      color: #fff;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .submit-btn:hover { background: var(--color-primary-hover); }
    .error {
      display: none;
      margin-bottom: 14px;
      padding: 10px 12px;
      border-radius: 8px;
      background: hsl(0, 86%, 97%);
      border: 1px solid hsl(0, 72%, 85%);
      color: hsl(0, 72%, 38%);
      font-size: 13px;
    }
    .error.show { display: block; }
    .hidden { display: none; }
    .hint {
      margin: 16px 0 0;
      font-size: 12px;
      color: var(--color-text-muted);
      text-align: center;
    }
  </style>
</head>
<body>
  <main class="card">
    <a class="brand" href="/">
      <img src="/brand/brandmark.svg" alt="DocAssistant mark" />
      <span>DocAssistant</span>
    </a>
    <div class="tabs" role="tablist">
      <button class="tab-btn active" id="tab-login" type="button">Sign In</button>
      <button class="tab-btn" id="tab-register" type="button">Create Account</button>
    </div>
    <div class="error" id="errorBox" role="alert"></div>
    <form id="authForm">
      <div id="nameGroup" class="hidden">
        <label for="nameInput">Full Name</label>
        <input id="nameInput" name="name" type="text" placeholder="Alex Rivera" autocomplete="name" />
      </div>
      <label for="emailInput">Work Email</label>
      <input id="emailInput" name="email" type="email" required placeholder="alex@example.com" autocomplete="email" />
      <label for="passwordInput">Password</label>
      <input id="passwordInput" name="password" type="password" required minlength="8" placeholder="At least 8 characters" autocomplete="current-password" />
      <button class="submit-btn" id="submitBtn" type="submit">Sign In</button>
    </form>
    <p class="hint">Secured natively with Cloudflare Web Crypto PBKDF2 + D1 Sessions.</p>
  </main>
  <script>
    let mode = 'login';
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const nameGroup = document.getElementById('nameGroup');
    const nameInput = document.getElementById('nameInput');
    const passwordInput = document.getElementById('passwordInput');
    const submitBtn = document.getElementById('submitBtn');
    const errorBox = document.getElementById('errorBox');
    const form = document.getElementById('authForm');

    function setMode(next) {
      mode = next;
      const isReg = mode === 'register';
      tabLogin.classList.toggle('active', !isReg);
      tabRegister.classList.toggle('active', isReg);
      nameGroup.classList.toggle('hidden', !isReg);
      nameInput.required = isReg;
      passwordInput.autocomplete = isReg ? 'new-password' : 'current-password';
      submitBtn.textContent = isReg ? 'Create Account' : 'Sign In';
      errorBox.classList.remove('show');
    }

    tabLogin.addEventListener('click', () => setMode('login'));
    tabRegister.addEventListener('click', () => setMode('register'));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorBox.classList.remove('show');
      const payload = {
        email: document.getElementById('emailInput').value,
        password: passwordInput.value,
      };
      if (mode === 'register') payload.name = nameInput.value;

      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errorBox.textContent = data.error || 'Authentication failed. Please try again.';
        errorBox.classList.add('show');
        return;
      }
      window.location.href = '/app';
    });
  </script>
</body>
</html>`;
}

export async function handleAuthRoutes(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const isHttps = url.protocol === "https:";

  if (request.method === "GET" && url.pathname === "/auth/login") {
    return new Response(renderAuthHtml(), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  if (request.method === "POST" && url.pathname === "/auth/register") {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const email = normalizeEmail(body.email);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!isValidEmail(email) || !name || password.length < 8) {
      return Response.json(
        { error: "Provide a valid email, name, and password (at least 8 characters)." },
        { status: 400 },
      );
    }

    const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
      .bind(email)
      .first<{ id: string }>();
    if (existing) {
      return Response.json({ error: "An account with that email already exists." }, { status: 409 });
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    await env.DB.prepare(
      "INSERT INTO users (id, email, name, password_hash, plan, created_at) VALUES (?, ?, ?, ?, 'free', ?)",
    )
      .bind(userId, email, name, passwordHash, now)
      .run();

    const setCookie = await createSessionCookie(userId, env, isHttps);
    return Response.json(
      { user: { id: userId, email, name, plan: "free" } },
      { status: 201, headers: { "Set-Cookie": setCookie } },
    );
  }

  if (request.method === "POST" && url.pathname === "/auth/login") {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";

    if (!isValidEmail(email) || !password) {
      return Response.json({ error: "Email and password are required." }, { status: 400 });
    }

    const row = await env.DB.prepare(
      "SELECT id, email, name, password_hash, plan FROM users WHERE email = ?",
    )
      .bind(email)
      .first<{ id: string; email: string; name: string; password_hash: string | null; plan: string }>();

    if (!row || !row.password_hash || !(await verifyPassword(password, row.password_hash))) {
      return Response.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const setCookie = await createSessionCookie(row.id, env, isHttps);
    return Response.json(
      { user: { id: row.id, email: row.email, name: row.name, plan: row.plan } },
      { status: 200, headers: { "Set-Cookie": setCookie } },
    );
  }

  if (request.method === "POST" && url.pathname === "/auth/logout") {
    const setCookie = await clearSession(request, env, isHttps);
    return Response.json({ ok: true }, { status: 200, headers: { "Set-Cookie": setCookie } });
  }

  return new Response("Not Found", { status: 404 });
}
