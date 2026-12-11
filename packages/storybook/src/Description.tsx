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

export function isSafeHref(href: string): boolean {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href.replace(/[\u0000-\u0020\u007f]/g, ''));
  return scheme === null || SAFE_SCHEMES.has(scheme[1].toLowerCase());
}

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
          text.text
        );
      }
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
        return isSafeHref(link.href) ? (
          <Link key={index} href={link.href} title={link.title ?? undefined} style={styles.link}>
            {children}
          </Link>
        ) : (
          <React.Fragment key={index}>{children}</React.Fragment>
        );
      }
      case 'image':
        return (token as Tokens.Image).text;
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
  const blocks = tokens.filter((token) => token.type !== 'space' && token.type !== 'hr');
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
