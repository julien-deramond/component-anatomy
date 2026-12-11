import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { marked } from 'marked';
import { describe, expect, it } from 'vitest';
import { Description, isSafeHref } from '../src/Description.js';
import type { DescriptionStyles } from '../src/Description.js';

const styles: DescriptionStyles = {
  code: { fontFamily: 'monospace' },
  link: { color: 'inherit' },
  list: { margin: 0 },
  paragraph: { margin: 0 },
  pre: { margin: 0 },
};

const render = (source: string): string =>
  renderToStaticMarkup(<Description source={source} styles={styles} />);

describe('Description', () => {
  it('renders plain text as one paragraph', () => {
    expect(render('The visible action text.')).toBe(
      '<p style="margin:0;margin-top:0">The visible action text.</p>'
    );
  });

  it('renders inline code, emphasis and links', () => {
    const html = render('Set `labelPosition="inside"`, **bold**, _soft_ and [docs](?path=/docs/button).');
    expect(html).toContain('<code style="font-family:monospace">labelPosition=&quot;inside&quot;</code>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>soft</em>');
    expect(html).toContain('<a href="?path=/docs/button" style="color:inherit">docs</a>');
    expect(html).not.toContain('`');
  });

  it('renders lists and separate paragraphs', () => {
    const html = render('First.\n\nSecond.\n\n- one\n- two');
    expect(html).toContain('<p style="margin:0;margin-top:0">First.</p>');
    expect(html).toContain('<p style="margin:0;margin-top:4px">Second.</p>');
    expect(html).toContain('<ul style="margin:0;margin-top:4px"><li>one</li><li>two</li></ul>');
  });

  it('shows raw HTML as text instead of injecting it', () => {
    const html = render('Hello <img src=x onerror="alert(1)"> world');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });

  it('drops the href of a link whose scheme can run script', () => {
    const html = render('[click](javascript:alert(1))');
    expect(html).not.toContain('href');
    expect(html).toContain('click');
  });

  it('renders links with the given link element', () => {
    const Link = ({ href, children }: { href: string; children?: React.ReactNode }) => (
      <span data-href={href}>{children}</span>
    );
    const html = renderToStaticMarkup(
      <Description source="[docs](?path=/docs/button)" styles={styles} link={Link} />
    );
    expect(html).toContain('<span data-href="?path=/docs/button">docs</span>');
  });

  it('ignores options set on the global marked instance', () => {
    marked.use({ gfm: false });
    try {
      expect(render('~~gone~~')).toContain('<del>gone</del>');
    } finally {
      marked.setOptions(marked.getDefaults());
    }
  });
});

describe('isSafeHref', () => {
  it('accepts relative URLs and http, https and mailto', () => {
    expect(isSafeHref('?path=/docs/button')).toBe(true);
    expect(isSafeHref('#anatomy')).toBe(true);
    expect(isSafeHref('/docs')).toBe(true);
    expect(isSafeHref('https://example.com')).toBe(true);
    expect(isSafeHref('mailto:a@example.com')).toBe(true);
  });

  it('rejects other schemes', () => {
    expect(isSafeHref('javascript:alert(1)')).toBe(false);
    expect(isSafeHref(' JavaScript:alert(1)')).toBe(false);
    expect(isSafeHref('data:text/html,hi')).toBe(false);
    expect(isSafeHref('java\tscript:alert(1)')).toBe(false);
    expect(isSafeHref('\u0000javascript:alert(1)')).toBe(false);
  });
});
