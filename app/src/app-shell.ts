import { LitElement, html, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { BillingSnapshot, DocumentItem, WorkspaceItem } from './types.js';

interface AuthUserProfile {
  id: string;
  email: string;
  name: string;
  plan: string;
}

// Server-side D1 record shapes (worker/src/db/types.ts).
interface WorkspaceRecord {
  id: string;
  payload: { name: string; description: string; color: string };
  updatedAt: string;
}

interface DocumentRecord {
  id: string;
  workspaceId: string;
  docType: string;
  payload: { title: string; body: string; wordCount: number };
  updatedAt: string;
}

function relativeDay(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return 'Just now';
  const days = Math.floor((Date.now() - then) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

function toWorkspace(rec: WorkspaceRecord): WorkspaceItem {
  return { id: rec.id, name: rec.payload.name, description: rec.payload.description };
}

function toDocument(rec: DocumentRecord): DocumentItem {
  return {
    id: rec.id,
    workspaceId: rec.workspaceId,
    title: rec.payload.title,
    docType: rec.docType,
    excerpt: rec.payload.body.slice(0, 160) || 'No content yet.',
    updatedAt: relativeDay(rec.updatedAt),
  };
}

@customElement('app-shell')
export class AppShell extends LitElement {
  static styles = css`
    :host {
      display: flex;
      min-height: 100vh;
      font-family: var(--font-sans);
      color: var(--color-text-main);
      background: var(--color-bg-subtle);
    }
    .sidebar {
      width: 260px;
      flex-shrink: 0;
      background: var(--color-nav-bg);
      color: var(--color-nav-text);
      display: flex;
      flex-direction: column;
      padding: 20px 16px;
      gap: 24px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--color-nav-text);
      font-weight: 700;
      font-size: 16px;
    }
    .brand img { width: 28px; height: 28px; }
    .section-label {
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--color-nav-muted);
      margin: 0 0 8px 8px;
    }
    .ws-list { display: flex; flex-direction: column; gap: 4px; }
    .ws-btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      text-align: left;
      border: none;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-nav-muted);
      padding: 10px 12px;
      font: inherit;
      font-size: 14px;
      cursor: pointer;
    }
    .ws-btn:hover { background: hsla(210, 40%, 98%, 0.08); color: var(--color-nav-text); }
    .ws-btn.active { background: var(--color-primary); color: #fff; font-weight: 600; }
    .ws-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ws-delete {
      display: none;
      border: none;
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 12px;
      opacity: 0.7;
      cursor: pointer;
      padding: 0 2px;
    }
    .ws-btn:hover .ws-delete, .ws-btn.active .ws-delete { display: inline; }
    .ws-delete:hover { opacity: 1; }
    .new-ws-btn {
      margin-top: 8px;
      width: 100%;
      border: 1px dashed hsla(215, 20%, 75%, 0.4);
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-nav-muted);
      padding: 8px 12px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .new-ws-btn:hover { color: var(--color-nav-text); border-color: var(--color-nav-muted); }
    .ws-form { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
    .ws-form input, .ws-form textarea {
      width: 100%;
      border: 1px solid hsla(215, 20%, 75%, 0.35);
      border-radius: var(--radius-sm);
      background: hsla(222, 47%, 11%, 0.6);
      color: var(--color-nav-text);
      font: inherit;
      font-size: 13px;
      padding: 8px 10px;
      box-sizing: border-box;
    }
    .ws-form-actions { display: flex; gap: 8px; }
    .ws-form-actions button {
      flex: 1;
      border: none;
      border-radius: var(--radius-sm);
      padding: 7px 10px;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .form-save { background: var(--color-primary); color: #fff; }
    .form-cancel { background: hsla(215, 20%, 75%, 0.15); color: var(--color-nav-text); }
    .user-footer {
      margin-top: auto;
      padding: 12px;
      border-top: 1px solid hsla(215, 20%, 75%, 0.2);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .user-name { font-size: 13px; font-weight: 600; color: var(--color-nav-text); }
    .user-email { font-size: 12px; color: var(--color-nav-muted); word-break: break-all; }
    .signout-btn {
      align-self: flex-start;
      border: 1px solid hsla(215, 20%, 75%, 0.35);
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-nav-text);
      padding: 6px 10px;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
    }
    .signout-btn:hover { background: hsla(210, 40%, 98%, 0.1); }
    .billing-card {
      margin-top: auto;
      padding: 12px;
      border-radius: var(--radius-sm);
      background: hsla(210, 40%, 98%, 0.06);
      border: 1px solid hsla(215, 20%, 75%, 0.18);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .billing-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .plan-pill {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 999px;
      background: hsla(175, 84%, 32%, 0.2);
      color: var(--color-accent);
    }
    .plan-pill.pro { background: var(--color-primary); color: #fff; }
    .usage-meta { font-size: 11px; color: var(--color-nav-muted); }
    .usage-bar { height: 5px; border-radius: 999px; background: hsla(215, 20%, 75%, 0.18); overflow: hidden; }
    .usage-fill { height: 100%; background: var(--color-accent); }
    .billing-btn {
      width: 100%;
      border: none;
      border-radius: var(--radius-sm);
      background: var(--color-primary);
      color: #fff;
      padding: 7px 10px;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .billing-btn.secondary {
      background: transparent;
      border: 1px solid hsla(215, 20%, 75%, 0.35);
      color: var(--color-nav-text);
    }
    .billing-notice {
      padding: 10px 14px;
      border-radius: var(--radius-sm);
      background: var(--color-accent-tint);
      color: var(--color-text-main);
      font-size: 13px;
    }
    .quota-banner {
      padding: 12px 16px;
      border-radius: var(--radius-sm);
      background: hsla(38, 92%, 50%, 0.14);
      border: 1px solid hsla(38, 92%, 50%, 0.45);
      color: var(--color-text-main);
      font-size: 13px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .quota-actions { display: flex; gap: 8px; flex-shrink: 0; }
    .quota-upgrade {
      border: none;
      border-radius: var(--radius-sm);
      background: var(--color-primary);
      color: #fff;
      padding: 6px 12px;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .quota-dismiss {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      background: var(--color-bg-base);
      color: var(--color-text-muted);
      padding: 6px 10px;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
    }
    .main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .topbar {
      height: 56px;
      background: var(--color-bg-base);
      border-bottom: 1px solid var(--color-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
    }
    .topbar-left { display: flex; align-items: center; gap: 12px; }
    .menu-btn {
      display: none;
      border: 1px solid var(--color-border);
      background: var(--color-bg-base);
      border-radius: var(--radius-sm);
      padding: 6px 10px;
      font: inherit;
      cursor: pointer;
    }
    .ws-title { font-size: 18px; font-weight: 600; margin: 0; }
    .badge {
      font-size: 12px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--color-accent-tint);
      color: var(--color-accent);
    }
    .content { padding: 24px; display: grid; gap: 16px; max-width: 860px; }
    .ws-desc { margin: 0 0 8px; color: var(--color-text-muted); font-size: 14px; }
    .add-note-btn {
      justify-self: start;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      background: var(--color-bg-base);
      color: var(--color-primary);
      padding: 8px 14px;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .add-note-btn:hover { border-color: var(--color-primary); }
    .note-form {
      background: var(--color-bg-base);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .note-form input, .note-form textarea {
      width: 100%;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      font: inherit;
      font-size: 14px;
      padding: 9px 12px;
      box-sizing: border-box;
      color: var(--color-text-main);
    }
    .note-form textarea { min-height: 84px; resize: vertical; }
    .note-form-actions { display: flex; gap: 8px; }
    .note-form-actions button {
      border: none;
      border-radius: var(--radius-sm);
      padding: 8px 14px;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .note-save { background: var(--color-primary); color: #fff; }
    .note-cancel { background: var(--color-bg-subtle); color: var(--color-text-muted); }
    .doc-card {
      background: var(--color-bg-base);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 18px 20px;
      box-shadow: var(--shadow-card);
    }
    .doc-head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
    .doc-title { font-size: 16px; font-weight: 600; margin: 0; }
    .doc-meta { display: flex; align-items: center; gap: 10px; font-family: var(--font-mono); font-size: 12px; color: var(--color-text-muted); }
    .doc-delete {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-text-muted);
      font: inherit;
      font-size: 11px;
      padding: 2px 8px;
      cursor: pointer;
    }
    .doc-delete:hover { color: hsl(0, 72%, 38%); border-color: hsl(0, 72%, 85%); }
    .doc-excerpt { margin: 8px 0 0; color: var(--color-text-muted); font-size: 14px; line-height: 1.5; }
    .empty-state { color: var(--color-text-muted); font-size: 14px; }
    .backdrop { display: none; }
    @media (max-width: 767px) {
      .menu-btn { display: inline-flex; align-items: center; }
      .sidebar {
        position: fixed;
        inset: 0 auto 0 0;
        z-index: 30;
        transform: translateX(-100%);
        transition: transform 0.2s ease;
      }
      .sidebar.open { transform: translateX(0); }
      .backdrop.open {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 20;
        background: hsla(222, 47%, 11%, 0.5);
      }
    }
  `;

  @state() private workspaces: WorkspaceItem[] = [];
  @state() private documents: DocumentItem[] = [];
  @state() private activeWorkspaceId = '';
  @state() private workspaceFormOpen = false;
  @state() private noteFormOpen = false;
  @state() private drawerOpen = false;
  @state() private user: AuthUserProfile | null = null;
  @state() private billing: BillingSnapshot | null = null;
  @state() private billingNotice = '';
  @state() private quotaNotice = '';
  @state() private billingBusy = false;

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.drawerOpen) {
      this.drawerOpen = false;
    }
  };

  private onPopState = () => {
    this.syncFromPath();
  };

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('popstate', this.onPopState);
    void this.boot();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('popstate', this.onPopState);
  }

  private async boot() {
    await this.loadProfile();
    await this.loadWorkspaces();
    const params = new URLSearchParams(window.location.search);
    if (params.get('billing') === 'success' && this.billing?.plan !== 'pro') {
      this.billingNotice = 'Confirming your Pro subscription with Stripe...';
      for (let i = 0; i < 6; i += 1) {
        await new Promise((r) => setTimeout(r, 1500));
        await this.loadProfile();
        if ((this.billing as BillingSnapshot | null)?.plan === 'pro') break;
      }
      this.billingNotice =
        (this.billing as BillingSnapshot | null)?.plan === 'pro'
          ? 'Pro plan active — thank you for upgrading!'
          : 'Checkout completed. Your plan will update once the webhook arrives.';
    }
  }

  private async loadProfile() {
    const res = await fetch('/api/me');
    if (res.status === 401) {
      window.location.href = '/auth/login';
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { user: AuthUserProfile; billing?: BillingSnapshot };
      this.user = data.user;
      if (data.billing) this.billing = data.billing;
    }
  }

  private async startUpgrade() {
    this.billingBusy = true;
    try {
      const res = await fetch('/api/billing/checkout', { method: 'POST' });
      const data = (await res.json()) as { url?: string; error?: string };
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      this.billingNotice = data.error ?? 'Could not start Stripe Checkout.';
    } finally {
      this.billingBusy = false;
    }
  }

  private async openPortal() {
    this.billingBusy = true;
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' });
      const data = (await res.json()) as { url?: string; error?: string };
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      this.billingNotice = data.error ?? 'Could not open Customer Portal.';
    } finally {
      this.billingBusy = false;
    }
  }

  private async signOut() {
    await fetch('/auth/logout', { method: 'POST' });
    window.location.href = '/';
  }

  private async loadWorkspaces() {
    const res = await fetch('/api/workspaces');
    if (!res.ok) return;
    const data = (await res.json()) as { workspaces: WorkspaceRecord[] };
    this.workspaces = data.workspaces.map(toWorkspace);

    const preferred = this.activeWorkspaceId;
    if (!this.workspaces.some((w) => w.id === preferred)) {
      this.activeWorkspaceId = this.workspaces[0]?.id ?? '';
    }
    if (this.activeWorkspaceId) {
      await this.loadDocuments(this.activeWorkspaceId);
    } else {
      this.documents = [];
    }
  }

  private async loadDocuments(workspaceId: string) {
    const res = await fetch(`/api/documents?workspaceId=${encodeURIComponent(workspaceId)}`);
    if (!res.ok) {
      this.documents = [];
      return;
    }
    const data = (await res.json()) as { documents: DocumentRecord[] };
    this.documents = data.documents.map(toDocument);
  }

  private syncFromPath() {
    const match = window.location.pathname.match(/^\/app\/workspaces\/([^/]+)/);
    if (match && this.workspaces.some((w) => w.id === match[1])) {
      this.activeWorkspaceId = match[1];
      void this.loadDocuments(match[1]);
    }
  }

  private selectWorkspace(id: string) {
    this.activeWorkspaceId = id;
    this.drawerOpen = false;
    this.noteFormOpen = false;
    window.history.pushState({}, '', `/app/workspaces/${id}`);
    void this.loadDocuments(id);
  }

  private async createWorkspace(name: string) {
    const res = await fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (res.status === 402) {
      const data = (await res.json()) as { error?: string };
      this.quotaNotice = data.error ?? 'Free plan workspace limit reached. Upgrade to Pro.';
      this.workspaceFormOpen = false;
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { workspace: WorkspaceRecord };
      this.workspaceFormOpen = false;
      this.quotaNotice = '';
      await this.loadProfile();
      await this.loadWorkspaces();
      this.selectWorkspace(data.workspace.id);
    }
  }

  private async deleteWorkspace(id: string) {
    const res = await fetch(`/api/workspaces/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await this.loadProfile();
      await this.loadWorkspaces();
    }
  }

  private async createDocument(title: string, body: string) {
    const res = await fetch('/api/documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: this.activeWorkspaceId, title, body }),
    });
    if (res.status === 402) {
      const data = (await res.json()) as { error?: string };
      this.quotaNotice = data.error ?? 'Free plan document limit reached. Upgrade to Pro.';
      this.noteFormOpen = false;
      return;
    }
    if (res.ok) {
      this.noteFormOpen = false;
      this.quotaNotice = '';
      await this.loadProfile();
      await this.loadDocuments(this.activeWorkspaceId);
    }
  }

  private async deleteDocument(id: string) {
    const res = await fetch(`/api/documents/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await this.loadProfile();
      await this.loadDocuments(this.activeWorkspaceId);
    }
  }

  private submitWorkspaceForm(e: SubmitEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const input = form.elements.namedItem('ws-name') as HTMLInputElement;
    const name = input.value.trim();
    if (name) void this.createWorkspace(name);
  }

  private submitNoteForm(e: SubmitEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const title = (form.elements.namedItem('note-title') as HTMLInputElement).value.trim();
    const body = (form.elements.namedItem('note-body') as HTMLTextAreaElement).value;
    if (title) void this.createDocument(title, body);
  }

  render() {
    const active = this.workspaces.find((w) => w.id === this.activeWorkspaceId) ?? null;
    const docs = active ? this.documents.filter((d) => d.workspaceId === active.id) : [];

    return html`
      <div class="backdrop ${this.drawerOpen ? 'open' : ''}" @click=${() => (this.drawerOpen = false)}></div>
      <aside class="sidebar ${this.drawerOpen ? 'open' : ''}" id="app-sidebar">
        <a class="brand" href="/">
          <img src="/brand/brandmark.svg" alt="DocAssistant logo" />
          <span>DocAssistant</span>
        </a>
        <div>
          <p class="section-label">Workspaces</p>
          <div class="ws-list">
            ${this.workspaces.map(
              (ws) => html`
                <button
                  class="ws-btn ${ws.id === this.activeWorkspaceId ? 'active' : ''}"
                  @click=${() => this.selectWorkspace(ws.id)}
                >
                  <span class="ws-name">${ws.name}</span>
                  <span
                    class="ws-delete"
                    role="button"
                    title="Delete workspace"
                    @click=${(e: MouseEvent) => {
                      e.stopPropagation();
                      void this.deleteWorkspace(ws.id);
                    }}
                  >✕</span>
                </button>
              `,
            )}
          </div>
          ${this.workspaceFormOpen
            ? html`
                <form class="ws-form" @submit=${(e: SubmitEvent) => this.submitWorkspaceForm(e)}>
                  <input name="ws-name" placeholder="Workspace name" required />
                  <div class="ws-form-actions">
                    <button type="submit" class="form-save">Create</button>
                    <button type="button" class="form-cancel" @click=${() => (this.workspaceFormOpen = false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              `
            : html`
                <button class="new-ws-btn" @click=${() => (this.workspaceFormOpen = true)}>+ New Workspace</button>
              `}
        </div>
        ${this.billing
          ? html`
              <div class="billing-card">
                <div class="billing-head">
                  <span class="usage-meta">Plan</span>
                  <span class="plan-pill ${this.billing.plan === 'pro' ? 'pro' : ''}">
                    ${this.billing.plan}
                  </span>
                </div>
                <div class="usage-meta">
                  Workspaces: ${this.billing.usage.workspaces}${this.billing.limits.workspacesMax !== null ? ` / ${this.billing.limits.workspacesMax}` : ' / ∞'}
                </div>
                <div class="usage-meta">
                  Docs: ${this.billing.usage.documents} / ${this.billing.limits.documentsMax}
                </div>
                <div class="usage-meta">
                  AI Credits: ${this.billing.usage.aiQueriesUsed} / ${this.billing.limits.aiQueriesPerMonth}
                </div>
                <div class="usage-bar">
                  <div
                    class="usage-fill"
                    style="width:${Math.min(100, Math.round((this.billing.usage.documents / this.billing.limits.documentsMax) * 100))}%"
                  ></div>
                </div>
                ${this.billing.plan === 'free'
                  ? html`
                      <button
                        class="billing-btn"
                        ?disabled=${this.billingBusy}
                        @click=${() => void this.startUpgrade()}
                      >
                        Upgrade to Pro ($19/mo)
                      </button>
                    `
                  : ''}
                ${this.billing.hasCustomer
                  ? html`
                      <button
                        class="billing-btn secondary"
                        ?disabled=${this.billingBusy}
                        @click=${() => void this.openPortal()}
                      >
                        Manage Billing
                      </button>
                    `
                  : ''}
              </div>
            `
          : ''}
        <div class="user-footer">
          <div class="user-name">${this.user?.name ?? 'Loading user...'}</div>
          <div class="user-email">${this.user?.email ?? ''}</div>
          <button class="signout-btn" @click=${() => void this.signOut()}>Sign Out</button>
        </div>
      </aside>
      <div class="main">
        <header class="topbar">
          <div class="topbar-left">
            <button
              class="menu-btn"
              aria-expanded=${String(this.drawerOpen)}
              aria-controls="app-sidebar"
              @click=${() => (this.drawerOpen = !this.drawerOpen)}
            >
              Menu
            </button>
            <h1 class="ws-title">${active?.name ?? 'No workspace yet'}</h1>
          </div>
          <span class="badge">${docs.length} docs</span>
        </header>
        <main class="content">
          ${this.quotaNotice
            ? html`
                <div class="quota-banner">
                  <span>${this.quotaNotice}</span>
                  <div class="quota-actions">
                    <button class="quota-upgrade" ?disabled=${this.billingBusy} @click=${() => void this.startUpgrade()}>
                      Upgrade to Pro
                    </button>
                    <button class="quota-dismiss" @click=${() => (this.quotaNotice = '')}>
                      Dismiss
                    </button>
                  </div>
                </div>
              `
            : ''}
          ${this.billingNotice
            ? html`<div class="billing-notice">${this.billingNotice}</div>`
            : ''}
          ${active
            ? html`
                <p class="ws-desc">${active.description || 'Add notes to get started.'}</p>
                ${this.noteFormOpen
                  ? html`
                      <form class="note-form" @submit=${(e: SubmitEvent) => this.submitNoteForm(e)}>
                        <input name="note-title" placeholder="Note title" required />
                        <textarea name="note-body" placeholder="Write your note..."></textarea>
                        <div class="note-form-actions">
                          <button type="submit" class="note-save">Save Note</button>
                          <button
                            type="button"
                            class="note-cancel"
                            @click=${() => (this.noteFormOpen = false)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    `
                  : html`
                      <button class="add-note-btn" @click=${() => (this.noteFormOpen = true)}>+ Add Note</button>
                    `}
                ${docs.map(
                  (doc) => html`
                    <article class="doc-card">
                      <div class="doc-head">
                        <h2 class="doc-title">${doc.title}</h2>
                        <span class="doc-meta">
                          ${doc.docType} · ${doc.updatedAt}
                          <button class="doc-delete" @click=${() => void this.deleteDocument(doc.id)}>
                            Delete
                          </button>
                        </span>
                      </div>
                      <p class="doc-excerpt">${doc.excerpt}</p>
                    </article>
                  `,
                )}
              `
            : html`
                <p class="empty-state">
                  You have no workspaces yet. Click "+ New Workspace" in the sidebar to create your first one.
                </p>
              `}
        </main>
      </div>
    `;
  }
}
