import React from 'react';
import { Marked } from 'marked';
import type { Token, Tokens } from 'marked';

export type DescriptionStyles = {
  code: React.CSSProperties;
  link: React.CSSProperties;
  list: React.CSSProperties;
  paragraph: React.CSSProperties;
  pre: React.CSSProperties;
};

export type DescriptionLink = React.ElementType<{
  href: string;
  title?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}>;

const SAFE_SCHEMES = new Set(['http', 'https', 'mailto']);
const md = new Marked();

// URL parsers ignore these characters, so a scheme split by them still counts.
const stripIgnored = (href: string): string => href.replace(/[\u0000-\u0020\u007f]/g, '');

export function isSafeHref(href: string): boolean {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(stripIgnored(href));
  return scheme === null || SAFE_SCHEMES.has(scheme[1].toLowerCase());
}

/** Whether a link leaves the page: it has a scheme or is protocol-relative (`//host`, `\\host`). */
export function isExternalHref(href: string): boolean {
  return /^([a-z][a-z0-9+.-]*:|[\\/]{2})/i.test(stripIgnored(href));
}

// marked decodes numeric character references but leaves named ones for the
// browser's HTML parser. React renders text as is, so decode the common ones.
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

const decodeEntities = (text: string): string =>
  text.replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name: string) => ENTITIES[name]);

const renderCheckbox = (token: Tokens.Checkbox, key: number): React.ReactNode => (
  <React.Fragment key={key}>
    <input type="checkbox" checked={token.checked} disabled readOnly />{' '}
  </React.Fragment>
);

function renderInline(
  tokens: Token[],
  styles: DescriptionStyles,
  Link: DescriptionLink
): React.ReactNode[] {
  return tokens.map((token, index) => {
    switch (token.type) {
      case 'text': {
        const text = token as Tokens.Text;
        return text.tokens ? (
          <React.Fragment key={index}>{renderInline(text.tokens, styles, Link)}</React.Fragment>
        ) : (
          decodeEntities(text.text)
        );
      }
      case 'checkbox':
        return renderCheckbox(token as Tokens.Checkbox, index);
      case 'escape':
        return (token as Tokens.Escape).text;
      case 'codespan':
        return (
          <code key={index} style={styles.code}>
            {(token as Tokens.Codespan).text}
          </code>
        );
      case 'strong':
        return <strong key={index}>{renderInline((token as Tokens.Strong).tokens, styles, Link)}</strong>;
      case 'em':
        return <em key={index}>{renderInline((token as Tokens.Em).tokens, styles, Link)}</em>;
      case 'del':
        return <del key={index}>{renderInline((token as Tokens.Del).tokens, styles, Link)}</del>;
      case 'br':
        return <br key={index} />;
      case 'link': {
        const link = token as Tokens.Link;
        const children = renderInline(link.tokens, styles, Link);
        const href = decodeEntities(link.href);
        return isSafeHref(href) ? (
          <Link
            key={index}
            href={href}
            title={link.title ? decodeEntities(link.title) : undefined}
            style={styles.link}
          >
            {children}
          </Link>
        ) : (
          <React.Fragment key={index}>{children}</React.Fragment>
        );
      }
      case 'image':
        return decodeEntities((token as Tokens.Image).text);
      default:
        return 'text' in token && typeof token.text === 'string' ? token.text : token.raw;
    }
  });
}

function renderBlocks(
  tokens: Token[],
  styles: DescriptionStyles,
  Link: DescriptionLink,
  tight = false
): React.ReactNode[] {
  // A `def` is a reference definition (`[id]: url`): its links already carry the URL.
  const blocks = tokens.filter(
    (token) => token.type !== 'space' && token.type !== 'hr' && token.type !== 'def'
  );
  return blocks.map((token, index) => {
    const paragraph = { ...styles.paragraph, marginTop: index === 0 ? 0 : 4 };
    switch (token.type) {
      case 'paragraph':
        return (
          <p key={index} style={paragraph}>
            {renderInline((token as Tokens.Paragraph).tokens, styles, Link)}
          </p>
        );
      case 'text': {
        const text = token as Tokens.Text;
        const inline = renderInline(text.tokens ?? [text], styles, Link);
        return tight ? (
          <React.Fragment key={index}>{inline}</React.Fragment>
        ) : (
          <p key={index} style={paragraph}>
            {inline}
          </p>
        );
      }
      case 'checkbox':
        return renderCheckbox(token as Tokens.Checkbox, index);
      case 'heading':
        return (
          <p key={index} style={paragraph}>
            <strong>{renderInline((token as Tokens.Heading).tokens, styles, Link)}</strong>
          </p>
        );
      case 'list': {
        const list = token as Tokens.List;
        const Tag = list.ordered ? 'ol' : 'ul';
        return (
          <Tag
            key={index}
            start={list.ordered && list.start !== '' ? list.start : undefined}
            style={{ ...styles.list, marginTop: index === 0 ? 0 : 4 }}
          >
            {list.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderBlocks(item.tokens, styles, Link, !item.loose)}</li>
            ))}
          </Tag>
        );
      }
      case 'code':
        return (
          <pre key={index} style={{ ...styles.pre, marginTop: index === 0 ? 0 : 4 }}>
            <code>{(token as Tokens.Code).text}</code>
          </pre>
        );
      case 'blockquote':
        return (
          <React.Fragment key={index}>
            {renderBlocks((token as Tokens.Blockquote).tokens, styles, Link)}
          </React.Fragment>
        );
      default:
        return (
          <p key={index} style={paragraph}>
            {token.raw.trim()}
          </p>
        );
    }
  });
}

export type DescriptionProps = {
  source: string;
  styles: DescriptionStyles;
  link?: DescriptionLink;
};

export const Description: React.FC<DescriptionProps> = ({ source, styles, link = 'a' }) => {
  const tokens = React.useMemo(() => md.lexer(source), [source]);
  return <>{renderBlocks(tokens, styles, link)}</>;
};
