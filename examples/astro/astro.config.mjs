import deramond from '@deramond.dev/astro/integration';
import { defineConfig } from 'astro/config';

import { sidebar } from './src/sidebar.mjs';

// In CI these are set by the workflow; locally they're undefined and Astro
// falls back to no site/base, so `localhost:4321` works without any prefix.
const site = process.env.SITE_URL;    // e.g. https://julien-deramond.github.io
const base = process.env.BASE_PATH;   // e.g. /component-anatomy
const root = (base ?? '').replace(/\/$/, '');

export default defineConfig({
  site,
  base,
  server: { port: 4321 },
  // Astro 7 defaults to compressHTML: 'jsx', which applies React's whitespace
  // rules and *drops* the line break between text and a following inline
  // element instead of collapsing it to a space — so prose wrapped before an
  // <a>/<code> renders as "Full guide inRendering customization". 'true' is
  // still lossless whitespace compression and keeps that space.
  compressHTML: true,
  // There is no docs home page: /docs/ opens the first one.
  redirects: { '/docs': `${root}/docs/core/` },
  integrations: [
    deramond({
      site: {
        name: 'Component Anatomy',
        description: 'Interactive anatomy documentation for design system components.',
      },
      brand: { mark: './src/brand/mark.svg', favicons: './src/brand/favicons/' },
      css: ['./src/styles/docs.css'],
      og: { art: './src/brand/og-art.png' },
      // The author's other tools, in a quiet row of the docs footer; the same
      // list on each of them, each leaving itself out. "More by Julien
      // Déramond" (the default) ends the row.
      related: [
        {
          name: 'dtgraph',
          description: 'Interactive dependency graph for DTCG design tokens',
          href: 'https://julien-deramond.github.io/dtgraph/',
        },
        {
          name: 'Transtyle',
          description: 'A compiler for design systems: native themes from one set of tokens',
          href: 'https://transtyle.github.io/transtyle/',
        },
        {
          name: 'Bootstrap Tokens',
          description: 'Bootstrap 6 as design tokens, with a theme builder',
          href: 'https://julien-deramond.github.io/bootstrap-tokens/',
        },
      ],
      docs: {
        // No version pill: the project ships several packages, each with its own version.
        tabs: [
          { label: 'Docs', href: `${root}/docs/` },
          { label: 'Storybook', href: `${root}/storybook/` },
        ],
        sidebar,
        edit: { repo: 'julien-deramond/component-anatomy', dir: 'examples/astro' },
      },
    }),
  ],
});
