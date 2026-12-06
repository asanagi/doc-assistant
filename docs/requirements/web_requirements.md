# Site Specification — DocAssistant

> Owns marketing information architecture, copy structure, layout archetypes, and static page boundaries. Visual tokens live in `../design/web_design.md`.

## 1. Brand Identity & Positioning
- **Brand Name:** DocAssistant *(swap for your niche brand, e.g., BriefVault, PolicyPilot)*
- **Theme Reference:** Theme 01 — Crisp Knowledge Slate (`docs/design/web_design.md`)
- **One-Sentence Value Proposition:** Turn scattered PDFs, policies, and notes into an isolated AI workspace that answers with verified `[Source]` citations in seconds.
- **Primary Audience:** Solo consultants, compliance leads, support managers, and technical founders.

## 2. Header Navigation & Responsive Contract
- **Desktop (`>= 768px`):** `[ Brandmark + Name ]   Features   Use Cases   Pricing   Contact   [ Sign In ] [ Start Free ]`
- **Mobile (`< 768px`):** Brand lockup left + `<button class="nav-toggle" aria-expanded="false" aria-controls="mobile-nav">` right; opens slide-down `#mobile-nav` drawer with all links + CTAs, dismisses on `Escape`, link click, or backdrop click, and locks body scroll (`overflow: hidden`) while open.
- **App Boundary Links:** `Sign In` and `Start Free` link to `/app` (implemented in Class 2; marketing pages carry zero auth/DB state).

## 3. Home Page Layout Archetypes (`index.html`)
1. **Outcome Hero (60/40 Split):** Eyebrow badge, outcome H1, 1-sentence value prop, dual CTAs (`Start Free` → `/app`, `View Pricing` → `/pricing`), and right-side static preview card showing a sample question + `[Source: policy.md#3]` badge.
2. **3 Feature Pillars Below the Hero (3-Column Equal-Height Grid):**
   - *Pillar 1 — Organized Knowledge Workspaces:* Upload docs and notes into isolated per-user workspaces with instant structured summaries.
   - *Pillar 2 — Grounded Answers with Citations:* Hybrid search retrieves exact passages and renders clickable `[Source]` proof — never unverified guesses.
   - *Pillar 3 — Bounded In-App AI Agent:* Summarize, tag, and organize records with explicit human approval cards before any change is saved.
3. **3–4 Target Use Cases / Industries (2x2 or 4-Column Responsive Grid):**
   - *Legal & Compliance:* Search contracts, SOPs, and regulatory checklists with line-level citations.
   - *Customer Support & Ops:* Ground onboarding answers and escalation playbooks in live internal docs.
   - *Engineering & Product Teams:* Query architecture notes, RFCs, and runbooks across workspaces.
   - *Solo Consultants & Researchers:* Synthesize client briefs and research notes into structured deliverables.
4. **Pricing Preview & Bottom CTA Banner:** Side-by-side **Free ($0/mo)** vs **Pro ($19/mo)** summary linking to `/pricing`, plus bottom `Launch Workspace` CTA.

## 4. Pricing Tiers (`pricing.html`) — Aligned with Class 3 Stripe Quotas
| Tier | Monthly Price | Workspaces & Docs | AI Queries & Agent |
|---|---|---|---|
| **Free** | `$0 / mo` | 1 Workspace · Up to 10 Docs | 25 grounded AI queries / month |
| **Pro** | `$19 / mo` | Unlimited Workspaces · 500 Docs | 1,000 AI queries / month + In-App AI Agent + Priority Gateway |

## 5. Multi-Page Map & Metadata Contract
- **`/` (`index.html`):** Hero, 3 Pillars, 4 Use Cases, Pricing Teaser, Bottom CTA.
- **`/pricing` (`pricing.html`):** Equal-height Free vs. Pro cards + billing FAQ.
- **`/contact` (`contact.html`):** Inquiry form protected by Cloudflare Turnstile + feedback state.
- **`/privacy` (`privacy.html`) & `/terms` (`terms.html`):** Zero-training guarantee, Google OAuth + D1 disclosures, and acceptable use terms.
- **`/404` (`404.html`):** Branded recovery page returning to `/`.
- **SEO & Social `<head>`:** Unique `<title>`, 150-char `<meta name="description">`, canonical URL, OpenGraph (`og:title`, `og:description`, `og:type`), Twitter summary card, and SVG favicon/manifest.
