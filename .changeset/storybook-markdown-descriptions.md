---
"@component-anatomy/storybook": minor
---

The panel and the docs blocks render a part's `description` as Markdown, as the core types document and the Astro integration already does. Raw HTML in a description shows as text, and a link keeps its `href` only when it is relative or uses `http`, `https` or `mailto`.
