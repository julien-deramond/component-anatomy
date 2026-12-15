# @component-anatomy/astro

## 0.4.0

### Minor Changes

- [#103](https://github.com/julien-deramond/component-anatomy/pull/103) [`2d562dd`](https://github.com/julien-deramond/component-anatomy/commit/2d562ddb5b71634777e770c2ea30368ab03635b3) Thanks [@julien-deramond](https://github.com/julien-deramond)! - New `markers` prop: every part gets a numbered badge on the canvas, and each panel entry shows the same number before its name and in its accessible name.

### Patch Changes

- [#104](https://github.com/julien-deramond/component-anatomy/pull/104) [`5db83fc`](https://github.com/julien-deramond/component-anatomy/commit/5db83fc485a2bbf4539a5ad1988d8c1e56d8333f) Thanks [@julien-deramond](https://github.com/julien-deramond)! - Badges and the hover overlay of a part inside a `<dialog>` or a popover now show above the top layer, a `root` with `display: contents` gets its badges, and a part listed twice in `parts` keeps the number of its first entry in the Astro panel.
- Updated dependencies [[`00f3847`](https://github.com/julien-deramond/component-anatomy/commit/00f3847e9a9a3a5aca87e808361fcc3a65903815), [`5db83fc`](https://github.com/julien-deramond/component-anatomy/commit/5db83fc485a2bbf4539a5ad1988d8c1e56d8333f)]:
  - @component-anatomy/core@0.3.0

## 0.3.0

### Minor Changes

- [#57](https://github.com/julien-deramond/component-anatomy/pull/57) [`2ff1a65`](https://github.com/julien-deramond/component-anatomy/commit/2ff1a65d022ac7d65af2c5fe1851dbb77dff6192) Thanks [@julien-deramond](https://github.com/julien-deramond)! - The font of the part id chips and of inline code in descriptions is now the CSS variable `--ca-code-font` ([#53](https://github.com/julien-deramond/component-anatomy/issues/53)), so a site can match them to its own monospace font. Unset, the previous monospace stack applies and nothing changes.

## 0.2.0

### Minor Changes

- [#47](https://github.com/julien-deramond/component-anatomy/pull/47) [`b1b257a`](https://github.com/julien-deramond/component-anatomy/commit/b1b257abad922ca51e3208a74df2dae2081498c8) Thanks [@julien-deramond](https://github.com/julien-deramond)! - Web Components support ([#46](https://github.com/julien-deramond/component-anatomy/issues/46)). Parts inside a web component's open shadow root are highlighted like any others, and a new `shadowParts` prop reads the native `part="…"` names instead of `data-part`. The preview is decorative and hidden from assistive technology, so the block also takes focusable elements inside open shadow roots out of the tab order. This includes elements of components that render after the page loaded.

### Patch Changes

- Updated dependencies [[`b1b257a`](https://github.com/julien-deramond/component-anatomy/commit/b1b257abad922ca51e3208a74df2dae2081498c8)]:
  - @component-anatomy/core@0.2.0

## 0.1.0

### Minor Changes

- [#35](https://github.com/julien-deramond/component-anatomy/pull/35) [`520601d`](https://github.com/julien-deramond/component-anatomy/commit/520601d6b65cb258fe2d5550349be62f39524d74) Thanks [@julien-deramond](https://github.com/julien-deramond)! - The panel's accent stays legible on any page. The active part's name, indicator and id chip, and the links in descriptions, now use `--ca-panel-accent`, which the block computes in the browser with `resolvePanelAccent()` from `@component-anatomy/core` (the same rule the Storybook table uses) against the background the panel actually sits on. On a dark page, `contrast` keeps its yellow and `minimal`'s grey or `blueprint`'s blue are lifted until they read; on a light page the presets are unchanged. A page-wide `--ca-label-bg` counts as the caller's own color and is only ever adjusted, never replaced. The sticky pill keeps the label's own background and text.

- [#33](https://github.com/julien-deramond/component-anatomy/pull/33) [`ad1a57d`](https://github.com/julien-deramond/component-anatomy/commit/ad1a57d4413660fd7b397dd362f2f4ecd4ea54cc) Thanks [@julien-deramond](https://github.com/julien-deramond)! - The anatomy panel can sit on a dark page. Every colour the block uses is now a CSS variable with its previous value as the default, so a light page renders exactly as before: `--ca-preview-dot`, `--ca-text-subtle`, `--ca-part-id-color`, `--ca-code-color`, `--ca-chip-bg`, `--ca-chip-border` and `--ca-indicator-border` are new, and the header slot and bold text reuse `--ca-part-desc-color` and `--ca-part-name-color`.

  Fix: a themed block (`theme={{ accent }}`) kept indigo on the active part's id chip and border and on the sticky pill's shadow. They now follow `--ca-label-bg`, and the pill's text and dot follow `--ca-label-fg`.

## 0.0.2

### Patch Changes

- Updated dependencies [[`35ca199`](https://github.com/julien-deramond/component-anatomy/commit/35ca1994aa8b08d79bb694d37921289072adbac9), [`c2e503d`](https://github.com/julien-deramond/component-anatomy/commit/c2e503d339948f780b28d202138bd3db2878e74c)]:
  - @component-anatomy/core@0.1.0
