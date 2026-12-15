# @component-anatomy/core

## 0.3.0

### Minor Changes

- [#100](https://github.com/julien-deramond/component-anatomy/pull/100) [`00f3847`](https://github.com/julien-deramond/component-anatomy/commit/00f3847e9a9a3a5aca87e808361fcc3a65903815) Thanks [@sjuareza11](https://github.com/sjuareza11)! - New `markers` option: every part gets a numbered badge on a corner of its element, all at once, in the documented order. Off by default. Badges never take the pointer, follow their part and stay inside the visible area. `renderMarker` customizes their content, and panel entries get `data-anatomy-number`.

### Patch Changes

- [#104](https://github.com/julien-deramond/component-anatomy/pull/104) [`5db83fc`](https://github.com/julien-deramond/component-anatomy/commit/5db83fc485a2bbf4539a5ad1988d8c1e56d8333f) Thanks [@julien-deramond](https://github.com/julien-deramond)! - Badges and the hover overlay of a part inside a `<dialog>` or a popover now show above the top layer, a `root` with `display: contents` gets its badges, and a part listed twice in `parts` keeps the number of its first entry in the Astro panel.

## 0.2.0

### Minor Changes

- [#47](https://github.com/julien-deramond/component-anatomy/pull/47) [`b1b257a`](https://github.com/julien-deramond/component-anatomy/commit/b1b257abad922ca51e3208a74df2dae2081498c8) Thanks [@julien-deramond](https://github.com/julien-deramond)! - Web Components support ([#46](https://github.com/julien-deramond/component-anatomy/issues/46)). Parts are now found inside open shadow roots: `data-part` works on a host, on its slotted children, and on elements inside its shadow tree, at any nesting depth.

  Web components that render after `createAnatomy()` are picked up too. That covers Lit and Stencil, which render asynchronously, and autoloaders that define elements once they are on the page. The registry watches every open shadow root it finds, and waits on `customElements.whenDefined()` for elements that are not defined yet. A `scroll` inside a shadow root now repositions the overlays as well.

  Part names changed in place are now detected too, in the light DOM as in shadow roots. Until now, changing a `data-part` value on an existing element needed a `refresh()`. Libraries like Lit bind attributes, as in `part=${selected ? 'tab selected' : 'tab'}`, so this comes up with web components often.

  ```js
  createAnatomy({ root, shadowParts: true });
  // <my-slider> ⟶ #shadow-root ⟶ <div part="track">, <div part="thumb">
  ```

  - **`shadowParts` option (new, off by default):** reads the native `part` attribute (CSS Shadow Parts, the one `::part()` styles) on elements inside shadow trees. Each space-separated name is a part id. Hovering an element with several names (`part="tab selected"`) highlights one of them: the first one listed in `parts`, or else among the panel's entries, and otherwise the element's first name. Elements with a single name behave as before.
  - **`parts:change` event (new):** fires when auto-discovery finds a different set of parts after the DOM changed. Integrations use it to update a panel built before a component rendered. It never fires when `parts` are passed explicitly.

  Closed shadow roots cannot be reached from outside a component and stay unsupported.

  Also fixes the DOM observer being disconnected after a `refresh()` or after a second dynamic update. Until now, `data-part` elements added later were no longer detected, and some panel listeners were left attached.

## 0.1.0

### Minor Changes

- [#22](https://github.com/julien-deramond/component-anatomy/pull/22) [`35ca199`](https://github.com/julien-deramond/component-anatomy/commit/35ca1994aa8b08d79bb694d37921289072adbac9) Thanks [@julien-deramond](https://github.com/julien-deramond)! - Add `resolvePanelAccent()`, for integrations that render a documentation panel in JS rather than CSS ([#20](https://github.com/julien-deramond/component-anatomy/pull/20)).

  A panel styled in CSS reads `var(--ca-label-bg)` and needs nothing new. One rendered in JS — the Storybook addon's table — has no cascade to inherit a controller's inline variables from, so it asks for the one color it needs instead. Both then paint the same token, and the panel cannot drift away from the canvas it describes.

  ```js
  import { resolvePanelAccent } from "@component-anatomy/core";

  const surface = { background: panelBg, foreground: panelText };
  resolvePanelAccent("contrast", theme, surface);
  ```

  Pass a `surface` and the accent is also checked for legibility on it. Presets are designed against your component, not against a panel: `contrast` is black on yellow, and on a dark panel that is 1.3:1 text — failing precisely the readers that preset exists for. When the accent falls under the requested ratio (4.5:1 by default), a color _you_ chose is darkened or lightened toward the panel's own text, never swapped for one you did not choose; a color that came from a preset may instead be replaced by one of that preset's own colors, whichever of the two keeps more of its color. A color the library cannot parse (`color-mix()`, `currentColor`, a named color) is returned untouched rather than guessed at.

  Also exported: `contrastRatio(foreground, background)` — the WCAG 2.1 ratio, compositing a translucent foreground onto the background first — the `PanelSurface` type, and `DEFAULT_ACCENT`, the built-in indigo.

- [#21](https://github.com/julien-deramond/component-anatomy/pull/21) [`c2e503d`](https://github.com/julien-deramond/component-anatomy/commit/c2e503d339948f780b28d202138bd3db2878e74c) Thanks [@julien-deramond](https://github.com/julien-deramond)! - Fix `theme.accent` being ignored when a `preset` is also set.

  The documented resolution order is default look → global CSS variables → `preset` → `theme` tokens, and `accent` is a theme token. It was not treated as one: `resolveThemeVars()` merged the preset and the theme into a single object before deriving the accent's tokens, and the merge lost which layer each token came from. A preset that spells out `labelBg` or `overlayBorder` — `contrast` and `blueprint` both do — then overwrote what the accent had derived.

  ```js
  createAnatomy({ root, preset: "contrast", theme: { accent: "#0d9488" } });
  // before: black border and label chip — the accent silently ignored
  // after:  teal border, wash and label chip; the rest of the preset kept
  ```

  The layers are now applied in order instead of merged. Within a single layer the shorthand still yields to a token you spell out yourself, so `theme: { accent, overlayBorder }` keeps behaving as before.

  This changes rendered overlay colors only for the combination of a preset _and_ `theme.accent`, which had no way of working as documented until now. Presets alone, accents alone, and explicit tokens are all unaffected.
