---
title: "Astro integration"
description: "@component-anatomy/astro — a ready-made two-column anatomy block: live preview left, documentation panel right. Markdown descriptions are rendered server-side; the only client JS is the core runtime."
---

## Installation

```sh
npm install @component-anatomy/astro
```

## Usage

```astro
---
import ComponentAnatomy from '@component-anatomy/astro/ComponentAnatomy.astro';
import Slider from '../components/Slider.astro';

const parts = [
  { id: 'track', name: 'Track', description: 'The rail the **thumb** moves on.' },
  { id: 'thumb', name: 'Thumb', description: 'The draggable control. `aria-valuenow` reflects the value.' },
];
---
<ComponentAnatomy parts={parts}>
  <Slider />
</ComponentAnatomy>
```

Your component just needs `data-part` attributes on the elements to document. Everything else — panel entries, hover sync, sticky active pill, keyboard focus — is generated.

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `parts` | `AnatomyPartDefinition[]` | — | Part list. Descriptions accept Markdown. |
| `preset` | `'default' \| 'minimal' \| 'contrast' \| 'blueprint'` | `'default'` | Visual preset for overlays and panel accent. |
| `theme` | `AnatomyTheme` | — | Token overrides, e.g. `{ accent: "#0d9488" }`. |
| `overlayLabel` | `boolean` | `true` | Show the floating name chip. |
| `shadowParts` | `boolean` | `false` | Also read the native `part` attribute inside web components' shadow roots. See [Web Components](../core/#web-components). |
| `markers` | `boolean` | `false` | Number every part at once, on the canvas and in the panel. See [Numbered markers](#numbered-markers). |
| `label` | `string` | "Component anatomy" | Accessible label of the block. |
| `class` | `string` | — | Extra class on the wrapper. |

## Theming

```astro
<ComponentAnatomy parts={parts} preset="blueprint">
  <Slider />
</ComponentAnatomy>

<ComponentAnatomy parts={parts} theme={{ accent: '#0d9488', overlayRadius: 8 }}>
  <Slider />
</ComponentAnatomy>
```

The theme is applied to both the canvas overlays and the panel accents (active entry, indicator dot, sticky pill). See it on the [theming demo](../../theming/).

## Header slot

```astro
<ComponentAnatomy parts={parts}>
  <Slider />
  <p slot="header">Hover a part below, or the component itself.</p>
</ComponentAnatomy>
```

## Numbered markers

```astro
<ComponentAnatomy parts={parts} markers>
  <Field />
</ComponentAnatomy>
```

With `markers`, every part gets a numbered badge on a corner of its element, and the panel shows the same number before its name. The anatomy then reads without a hover: on a touch screen, in a screenshot, on a slide. It's off by default, because dense components get crowded fast.

The numbers follow the order of `parts`, starting at 1. Elements that share a part share its number. The panel is rendered on the server, so it only shows numbers when you pass `parts`. Without them, only the canvas is numbered.

The badges are hidden from screen readers, so each entry's accessible name carries the number too: "1, Label". They use the label tokens (`--ca-label-bg`, `--ca-label-fg`, `--ca-label-font`), so a `preset` or a `theme` colors the canvas badges and the panel's numbers alike. How the badges are placed and clipped is in the [core option](../core/#numbered-markers). See them on the [numbered markers demo](../../markers/).

## Layout customization

The block exposes CSS variables of its own:

```css
.my-anatomy {
  --ca-gap: 3rem;                 /* column gap */
  --ca-preview-bg: #ffffff;       /* preview background */
  --ca-preview-padding: 4rem 2rem;
  --ca-panel-max-height: 600px;
}
```

## View transitions

The client script re-initializes on `astro:page-load`, so it works with Astro view transitions out of the box.

## Live examples

- [Button](../../button/), [Slider](../../slider/) — custom Astro components
- [Bootstrap via CDN](../../bs-button/) — Button, Alert, Card, Badge, Navbar
- [Shadcn-style components](../../shadcn/)
- [Web Component](../../web-component/) — parts inside a shadow root
- [Numbered markers](../../markers/) — every part numbered at once, an input inside its container
