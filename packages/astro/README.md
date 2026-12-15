# @component-anatomy/astro

> Astro integration for component-anatomy — SSR-rendered Markdown descriptions, live hover sync, zero client-side Markdown bundle.

## Installation

```bash
npm install @component-anatomy/astro
```

## Usage

Import the `<ComponentAnatomy>` component and wrap any HTML you want to document:

```astro
---
import ComponentAnatomy from '@component-anatomy/astro/ComponentAnatomy.astro';

const parts = [
  {
    id: 'track',
    name: 'Track',
    description: 'The **rail** where the thumb slides. Takes full width of the container.',
  },
  {
    id: 'thumb',
    name: 'Thumb',
    description: 'The draggable handle. Constrained to the `Track`.',
  },
];
---

<ComponentAnatomy parts={parts}>
  <div class="slider">
    <div class="track" data-part="track"></div>
    <div class="thumb" data-part="thumb"></div>
  </div>
</ComponentAnatomy>
```

## Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `parts` | `AnatomyPartDefinition[]` | No | Part definitions. If omitted, parts are auto-discovered from `data-part` attributes. |
| `preset` | `'default' \| 'minimal' \| 'contrast' \| 'blueprint'` | No | Visual preset for overlays and panel accent. |
| `theme` | `AnatomyTheme` | No | Theme token overrides, e.g. `{ accent: '#0d9488', overlayRadius: 8 }`. |
| `overlayLabel` | `boolean` | No | Show the floating name chip. Default `true`. |
| `shadowParts` | `boolean` | No | Also read the native `part` attribute inside web components' shadow roots. Default `false`. |
| `markers` | `boolean` | No | Number every part at once, on the canvas and in the panel. Default `false`. See [Numbered markers](#numbered-markers). |
| `label` | `string` | No | Accessible label of the block. Default "Component anatomy". |
| `class` | `string` | No | Extra class on the wrapper. |

## Theming

```astro
<ComponentAnatomy parts={parts} preset="blueprint">
  <Slider />
</ComponentAnatomy>

<ComponentAnatomy parts={parts} theme={{ accent: '#0d9488' }}>
  <Slider />
  <p slot="header">Hover a part below, or the component itself.</p>
</ComponentAnatomy>
```

The theme applies to both the canvas overlays and the panel accents. Layout variables (`--ca-gap`, `--ca-preview-bg`, `--ca-preview-padding`, `--ca-panel-max-height`) can be set on the wrapper via `class`. Full guide: [customization docs](https://julien-deramond.github.io/component-anatomy/docs/customization).

### On a dark page

Every colour the block uses is a CSS variable, with a light default. Set them on the wrapper via `class`, or on `:root` for every block on the page:

| Variable | Default | Colours |
|---|---|---|
| `--ca-preview-bg` | `#f9fafb` | Preview background |
| `--ca-preview-border` | `#e5e7eb` | Preview border |
| `--ca-preview-dot` | `#d1d5db` | Preview dot grid |
| `--ca-part-name-color` | `#111827` | Part names, bold text in descriptions |
| `--ca-part-desc-color` | `#4b5563` | Descriptions, the header slot |
| `--ca-text-subtle` | `#9ca3af` | Headings inside descriptions, the empty state |
| `--ca-part-id-color` | `#6b7280` | The part id chip |
| `--ca-code-color` | `#374151` | Inline code in descriptions |
| `--ca-code-font` | `ui-monospace, 'Cascadia Code', 'Fira Mono', monospace` | Font of the part id chips and inline code in descriptions |
| `--ca-chip-bg` / `--ca-chip-border` | `#f3f4f6` / `#e5e7eb` | Part id chips, inline code, the scrollbar |
| `--ca-indicator-border` | `#d1d5db` | The dot beside an inactive part |
| `--ca-item-active-bg` | indigo wash | The active entry |
| `--ca-label-bg` / `--ca-label-fg` | `#4f46e5` / `#fff` | Accent: overlay labels, the sticky pill, the active part name, id chip, dot and border |

A theme's `accent` sets `--ca-label-bg`, so the active entry, its id chip and the sticky pill follow the theme.

```css
.dark-docs {
  --ca-preview-bg: #1e293b;
  --ca-preview-border: #334155;
  --ca-preview-dot: #334155;
  --ca-part-name-color: #f1f5f9;
  --ca-part-desc-color: #94a3b8;
  --ca-part-id-color: #94a3b8;
  --ca-code-color: #e2e8f0;
  --ca-chip-bg: #0f172a;
  --ca-chip-border: #334155;
  --ca-indicator-border: #64748b;
}
```

## Numbered markers

```astro
<ComponentAnatomy parts={parts} markers>
  <Slider />
</ComponentAnatomy>
```

With `markers`, every part gets a numbered badge on a corner of its element, and the panel shows the same number before its name. The anatomy then reads without a hover: on a touch screen, in a screenshot, on a slide. It's off by default, because dense components get crowded fast.

- Numbers follow the order of `parts`, starting at 1. Elements that share a part share its number.
- The panel is rendered on the server, so it only shows numbers when you pass `parts`. Without them, only the canvas is numbered.
- The badges are `aria-hidden`, so each entry's accessible name carries the number too: "1, Track".
- Badges and numbers use the label tokens (`--ca-label-bg`, `--ca-label-fg`, `--ca-label-font`), so `preset` and `theme` colour both.

Placement and clipping come from the core option: [Numbered markers](https://github.com/julien-deramond/component-anatomy/tree/main/packages/core#numbered-markers).

`AnatomyPartDefinition`:

```ts
{
  id: string;           // Matches the data-part value on the DOM element
  name: string;         // Display name shown in the panel
  description?: string; // Raw Markdown — rendered server-side by marked
}
```

## How it works

- The server renders the two-column layout (preview + panel) with Markdown descriptions converted to HTML by [`marked`](https://marked.js.org/) — no Markdown library is shipped to the browser
- The client script calls `createAnatomy()` from `@component-anatomy/core` to wire up hover sync and overlays
- Multiple `<ComponentAnatomy>` instances on the same page are isolated via a random instance ID

## Requirements

- Astro ≥ 4.0
- Node ≥ 18

## License

MIT
