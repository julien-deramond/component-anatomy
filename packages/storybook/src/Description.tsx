import React from 'react';
import { marked } from 'marked';
import type { Token, Tokens } from 'marked';

export type DescriptionStyles = {
  code: React.CSSProperties;
  link: React.CSSProperties;
  list: React.CSSProperties;
  paragraph: React.CSSProperties;
  pre: React.CSSProperties;
};

const SAFE_SCHEMES = new Set(['http', 'https', 'mailto']);

export function isSafeHref(href: string): boolean {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href.trim());
  return scheme === null || SAFE_SCHEMES.has(scheme[1].toLowerCase());
}

function renderInline(tokens: Token[], styles: DescriptionStyles): React.ReactNode[] {
  return tokens.map((token, index) => {
    switch (token.type) {
      case 'text': {
        const text = token as Tokens.Text;
        return text.tokens ? (
          <React.Fragment key={index}>{renderInline(text.tokens, styles)}</React.Fragment>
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
        return <strong key={index}>{renderInline((token as Tokens.Strong).tokens, styles)}</strong>;
      case 'em':
        return <em key={index}>{renderInline((token as Tokens.Em).tokens, styles)}</em>;
      case 'del':
        return <del key={index}>{renderInline((token as Tokens.Del).tokens, styles)}</del>;
      case 'br':
        return <br key={index} />;
      case 'link': {
        const link = token as Tokens.Link;
        const children = renderInline(link.tokens, styles);
        return isSafeHref(link.href) ? (
          <a key={index} href={link.href} title={link.title ?? undefined} style={styles.link}>
            {children}
          </a>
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
  tight = false
): React.ReactNode[] {
  const blocks = tokens.filter((token) => token.type !== 'space' && token.type !== 'hr');
  return blocks.map((token, index) => {
    const paragraph = { ...styles.paragraph, marginTop: index === 0 ? 0 : 4 };
    switch (token.type) {
      case 'paragraph':
        return (
          <p key={index} style={paragraph}>
            {renderInline((token as Tokens.Paragraph).tokens, styles)}
          </p>
        );
      case 'text': {
        const text = token as Tokens.Text;
        const inline = renderInline(text.tokens ?? [text], styles);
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
            <strong>{renderInline((token as Tokens.Heading).tokens, styles)}</strong>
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
              <li key={itemIndex}>{renderBlocks(item.tokens, styles, !item.loose)}</li>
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
            {renderBlocks((token as Tokens.Blockquote).tokens, styles)}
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
};

export const Description: React.FC<DescriptionProps> = ({ source, styles }) => {
  const tokens = React.useMemo(() => marked.lexer(source), [source]);
  return <>{renderBlocks(tokens, styles)}</>;
};
