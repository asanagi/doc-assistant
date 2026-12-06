# Web Design System & Tokens

> Locked visual contract for `site/` (Class 1) and `app/` Lit Shadow DOM (Class 2+). Zero external CSS libraries.

## Selected Direction
- **Theme:** Theme 01 — Crisp Knowledge Slate
- **Header Mode:** Solid dark slate navbar (`hsl(222, 47%, 11%)`) with high-contrast light wordmark
- **Body Mode:** Crisp light canvas (`#FFFFFF` / `#F8FAFC`) for long-form readability

## CSS Custom Properties (`:root`)
```css
:root {
  /* HSL Color Primitives */
  --brand-h: 224;
  --brand-s: 64%;
  --brand-l: 33%;
  --accent-h: 175;
  --accent-s: 84%;
  --accent-l: 32%;

  /* Semantic Surface & Text Tokens */
  --color-primary: hsl(var(--brand-h), var(--brand-s), var(--brand-l));
  --color-primary-hover: hsl(var(--brand-h), var(--brand-s), 26%);
  --color-accent: hsl(var(--accent-h), var(--accent-s), var(--accent-l));
  --color-accent-tint: hsla(var(--accent-h), var(--accent-s), var(--accent-l), 0.12);

  --color-nav-bg: hsl(222, 47%, 11%);
  --color-bg-base: hsl(0, 0%, 100%);
  --color-bg-subtle: hsl(210, 40%, 98%);
  --color-text-main: hsl(222, 47%, 11%);
  --color-text-muted: hsl(215, 19%, 35%);
  --color-border: hsl(214, 32%, 85%);

  /* Typography & Layout Scale */
  --font-sans: 'Inter', system-ui, -apple-system, sans-serif;
  --font-mono: 'Fira Code', ui-monospace, monospace;
  --radius-sm: 6px;
  --radius-md: 10px;
  --shadow-card: 0 4px 14px hsla(222, 47%, 11%, 0.06);
}
```

## Layout & Accessibility Floor
- **Equal-Height Cards:** Use CSS Grid / Flexbox column layout (`height: 100%`) across feature pillars, use cases, and pricing cards.
- **WCAG AA Contrast:** Minimum `4.5:1` for body copy and button labels; minimum `3:1` for large headings and UI borders.
- **Visible Focus Rings:** Never strip `:focus-visible` outlines (`2px solid var(--color-accent)`).
