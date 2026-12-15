<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/logo-title-dark.svg"><source media="(prefers-color-scheme: light)" srcset=".github/logo-title-light.svg"><img src=".github/logo-title-light.png" width="572" alt="Component Anatomy"></picture></h1>

<p align="center">Interactive anatomy documentation for design system components — live, in-browser, framework-agnostic.</p>

<p align="center"><a href="https://julien-deramond.github.io/component-anatomy/"><strong>Open the docs »</strong></a></p>

<p align="center">
  <a href="https://julien-deramond.github.io/component-anatomy/">Docs</a>
  ·
  <a href="https://julien-deramond.github.io/component-anatomy/storybook/">Storybook</a>
  ·
  <a href="#packages">Packages</a>
  ·
  <a href="https://github.com/julien-deramond/component-anatomy/issues/new/choose">Report a bug</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@component-anatomy/core"><img src="https://img.shields.io/npm/v/@component-anatomy/core?style=flat&label=%40component-anatomy%2Fcore&labelColor=16181E&color=3AB9BF" alt="@component-anatomy/core on npm"></a>
  <a href="https://www.npmjs.com/package/@component-anatomy/astro"><img src="https://img.shields.io/npm/v/@component-anatomy/astro?style=flat&label=%40component-anatomy%2Fastro&labelColor=16181E&color=3AB9BF" alt="@component-anatomy/astro on npm"></a>
  <a href="https://www.npmjs.com/package/@component-anatomy/storybook"><img src="https://img.shields.io/npm/v/@component-anatomy/storybook?style=flat&label=%40component-anatomy%2Fstorybook&labelColor=16181E&color=3AB9BF" alt="@component-anatomy/storybook on npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/julien-deramond/component-anatomy?style=flat&labelColor=16181E&color=2D7579" alt="Licence: MIT"></a>
</p>

<p align="center">
  <a href="https://julien-deramond.github.io/component-anatomy/"><img src="./docs/media/anatomy.gif" alt="Hovering a part name in the panel highlights the matching element of the slider, and hovering the slider highlights its entry in the panel" width="100%"></a>
</p>

## The problem

Design systems document component anatomy as static annotated images exported from Figma. Those images go stale, live in a design file most developers can't access, and offer no interactivity.

**Component Anatomy** turns `data-part` attributes on live DOM elements into an interactive, synchronized documentation panel — directly alongside the rendered component:

- Hover a part name in the panel → an overlay highlights the matching element(s) on the live component
- Hover a `data-part` element → the panel scrolls to and highlights the matching entry
- Turn on `markers` → every part carries a numbered badge at once, matching its number in the panel, so the anatomy also reads on a touch screen or in a screenshot

## Packages

| Package | Description |
|---------|-------------|
| [`@component-anatomy/core`](./packages/core) | Framework-agnostic runtime — works anywhere a DOM exists |
| [`@component-anatomy/astro`](./packages/astro) | Astro component with SSR Markdown panel and zero-config hover sync |
| [`@component-anatomy/storybook`](./packages/storybook) | Storybook 10/11 addon — "Anatomy" panel synced with the story canvas, plus an `<Anatomy>` block for MDX |

---

## Quick start

### Plain HTML (any bundler)

```html
<div id="preview">
  <div class="slider">
    <div class="track" data-part="track"></div>
    <div class="thumb" data-part="thumb"></div>
  </div>
</div>

<div id="panel">
  <div data-anatomy-item="track" tabindex="0">Track — the rail the thumb moves on</div>
  <div data-anatomy-item="thumb" tabindex="0">Thumb — the draggable control</div>
</div>
```

```js
import { createAnatomy } from '@component-anatomy/core';

const controller = createAnatomy({
  root: document.querySelector('#preview'),
  panel: document.querySelector('#panel'),
  parts: [
    { id: 'track', name: 'Track', description: 'The rail the thumb moves on.' },
    { id: 'thumb', name: 'Thumb', description: 'The draggable control.' },
  ],
});
```

Omit `parts` and they're auto-discovered from the DOM (`leading-icon` → "Leading Icon").

### No build step (CDN / IIFE)

```html
<script src="https://unpkg.com/@component-anatomy/core/dist/index.iife.js"></script>
<script>
  ComponentAnatomy.createAnatomy({
    root: document.querySelector('#preview'),
    panel: document.querySelector('#panel'),
  });
</script>
```

### Astro

```astro
---
import ComponentAnatomy from '@component-anatomy/astro/ComponentAnatomy.astro';
const parts = [
  { id: 'track', name: 'Track', description: 'The rail the **thumb** moves on.' },
  { id: 'thumb', name: 'Thumb', description: 'The draggable control.' },
];
---
<ComponentAnatomy parts={parts} theme={{ accent: '#0d9488' }}>
  <Slider />
</ComponentAnatomy>
```

### Storybook

```ts
// .storybook/main.ts
export default { addons: ['@component-anatomy/storybook'] };
```

```ts
// .storybook/preview.ts — only if you use CSF Next (the default in Storybook 11)
import { definePreview } from '@storybook/your-framework';
import componentAnatomy from '@component-anatomy/storybook';

export default definePreview({ addons: [componentAnatomy()] });
```

```ts
// Button.stories.ts
export const Anatomy: Story = {
  parameters: {
    anatomy: {
      parts: [
        { id: 'icon', name: 'Icon', description: 'Optional leading glyph.' },
        { id: 'label', name: 'Label', description: 'The visible action text.' },
      ],
    },
  },
};
```

The same canvas-and-table pairing renders inside an MDX docs page, next to the preview:

```mdx
import { Anatomy } from '@component-anatomy/storybook/blocks';

<Anatomy of={ButtonStories.Anatomy} />
```

---

## Core API concepts

| Concept | Role |
|---------|------|
| `data-part="id"` | Marks an element in the live component as a documented part. Multiple elements may share an id (all highlight together). |
| `data-anatomy-item="id"` | Marks a panel entry as documentation for that part. |
| `createAnatomy(options)` | Wires a root + panel pair, returns a controller. |
| Controller | `highlight(id)`, `unhighlight()`, `refresh()`, `destroy()`, `on(event, fn)`, `getParts()`, `setTheme(theme, preset?)` |
| Events | `part:enter` / `part:leave` — build your own integrations on top. |

Overlays are rendered into `document.body` (escaping ancestor stacking contexts), positioned with `getBoundingClientRect`, repositioned on scroll/resize/`ResizeObserver`, and re-bound automatically when `data-part` elements are added or removed (`MutationObserver`). Nested parts and multiple independent instances per page are supported.

Each side tells the controller returned by `createAnatomy`, which answers on the other side: an overlay box on the element, a highlighted panel entry. A part id (`data-part="thumb"`, `data-anatomy-item="thumb"`) ties the two.

```mermaid
%%{init: {"fontFamily": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", "flowchart": {"wrappingWidth": 480, "rankSpacing": 24, "padding": 8}, "theme": "base", "themeVariables": {"darkMode": true, "dropShadow": "none", "background": "#0A0C11", "fontFamily": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", "fontSize": "14px", "primaryColor": "#16181E", "primaryTextColor": "#E6E8EC", "primaryBorderColor": "#6C6F76", "secondaryColor": "#16181E", "tertiaryColor": "#0A0C11", "lineColor": "#3AB9BF", "textColor": "#E6E8EC", "clusterBkg": "#0A0C11", "clusterBorder": "#292C33", "titleColor": "#8F929A", "edgeLabelBackground": "#0A0C11"}}}%%
flowchart LR
  accTitle: How the preview and the anatomy panel stay in sync
  accDescr: The controller returned by createAnatomy sits between the live component and the docs panel. Hovering an element marked data-part tells the controller, which marks the panel entry with the same id. Hovering or focusing a panel entry tells the controller, which draws an overlay box on the matching elements.

  subgraph field[" "]
    direction LR
    subgraph preview["01 · PREVIEW"]
      el["data-part"]
    end
    subgraph runtime["02 · RUNTIME"]
      ctl["createAnatomy()"]
    end
    subgraph panel["03 · PANEL"]
      entry["data-anatomy-item"]
    end
    el <-- "hover, box" --> ctl
    ctl <-- "hover, mark" --> entry
  end

  linkStyle default stroke-width:1.5px,color:#8F929A
  style field fill:#0A0C11,stroke:#292C33
```

## Rendering customization

Zero-config default, one-line theming, full hooks. Resolution order: default look → global `--ca-*` CSS variables → `preset` → `theme` tokens.

```js
createAnatomy({
  root, panel,

  // 1. Named presets: 'default' | 'minimal' | 'contrast' | 'blueprint'
  preset: 'blueprint',

  // 2. Theme tokens — `accent` derives border/wash/label from one brand color
  theme: { accent: '#0d9488', overlayRadius: 8, transitionMs: 0 },

  // 3. Overlay hooks
  overlay: {
    label: true,             // floating name chip
    padding: 4,              // inflate boxes by 4px
    className: 'my-overlay', // your CSS class on every box
    renderLabel: ({ part, index }) => `${part.name} #${index + 1}`,
    decorateOverlay: (box, ctx) => box.append(makeBadge(ctx.part)),
  },
});

// Runtime switching (theme pickers, dark mode…)
controller.setTheme({ accent: '#e11d48' }, 'minimal');
```

Or theme site-wide with CSS only:

```css
:root {
  --ca-overlay-border: #e11d48;
  --ca-overlay-bg: rgb(225 29 72 / 0.12);
  --ca-label-bg: #e11d48;
}
```

The panel follows the same tokens as the overlays, so a preset themes both. Panels rendered in CSS pick that up through `var(--ca-label-bg)`; panels rendered in JS ask for it:

```js
import { resolvePanelAccent } from '@component-anatomy/core';

// The accent for a panel — checked against the surface it is drawn on, so
// `contrast`'s black does not end up at 1.3:1 on a dark panel.
resolvePanelAccent('contrast', theme, { background: '#222325', foreground: '#c9cccf' });
```

Full token table and recipes: [customization guide](https://julien-deramond.github.io/component-anatomy/docs/customization).

## Framework integrations

- **Astro** — `<ComponentAnatomy parts={...} preset theme overlayLabel markers>` with SSR Markdown descriptions, sticky active pill, `header` slot. [Guide](https://julien-deramond.github.io/component-anatomy/docs/astro)
- **Storybook 10/11** — `parameters.anatomy = { parts, preset, theme, root, disable }`, auto-discovery included, any renderer, Markdown descriptions. Plus an `<Anatomy of={…} />` doc block for MDX pages. [Guide](https://julien-deramond.github.io/component-anatomy/docs/storybook)
- **React/Vue/Svelte** — use the core in a mount effect; dedicated wrappers are on the roadmap.

## Real-world examples

- **Bootstrap via CDN** — annotate Bootstrap markup directly: [Button, Alert, Card, Badge, Navbar demos](https://julien-deramond.github.io/component-anatomy/bs-button)

  ```html
  <button type="button" class="btn btn-primary" data-part="button">
    <span class="spinner-border spinner-border-sm" data-part="spinner"></span>
    <span data-part="label">Loading…</span>
  </button>
  ```

- **Shadcn-style in CDN contexts** — ids mirror shadcn slot names: [Card & Button demo](https://julien-deramond.github.io/component-anatomy/shadcn)

  ```html
  <div class="card" data-part="card">
    <div data-part="card-header">
      <h3 data-part="card-title">Create project</h3>
      <p data-part="card-description">Deploy in one click.</p>
    </div>
    <div data-part="card-content">…</div>
    <div data-part="card-footer">…</div>
  </div>
  ```

## Repository layout

```
packages/
  core/        @component-anatomy/core       — the runtime
  astro/       @component-anatomy/astro      — Astro component
  storybook/   @component-anatomy/storybook  — Storybook addon
examples/
  plain-html/  zero-build IIFE example
  sandbox/     Vite playground: presets, live theming, overlay hooks, dynamic DOM
  astro/       the docs site + demos (deployed to GitHub Pages)
  storybook/   Storybook 11 instance using the addon
```

### Running locally

```bash
pnpm install
pnpm run build:packages

pnpm --filter examples-sandbox dev      # localhost:5173
pnpm --filter examples-astro dev        # localhost:4321
pnpm --filter examples-storybook dev    # localhost:6006

pnpm test                               # core unit tests (vitest + jsdom)
```

## Troubleshooting

The short list — full page [here](https://julien-deramond.github.io/component-anatomy/docs/faq):

- **No overlays?** Check `controller.getParts()`, and that `root` contains your `data-part` elements. Extreme z-index apps: `theme: { zIndex: 100000 }`.
- **Panel not reacting?** `data-anatomy-item` must match `data-part` exactly; call `refresh()` after replacing panel DOM.
- **Misplaced overlays after animations?** Call `controller.refresh()` or re-highlight; scroll/resize are tracked automatically.

## Contributing

PRs welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md). Releases are managed with [changesets](./RELEASING.md).

## License

[MIT](./LICENSE)
