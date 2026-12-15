import type { AnatomyPartDefinition, MarkerOptions, MarkerRenderContext } from './types.js';
import { createProbe, layerFor, originOf, parentOf } from './layer.js';

const MARKER_CLASS = 'ca-marker';
/** Set on every badge core creates, so the registry can skip them without guessing from a class a page might use. */
export const MARKER_ATTRIBUTE = 'data-anatomy-marker';
const HIDDEN_CLASS = 'ca-marker--hidden';
const STYLE_ID = 'ca-marker-styles';
const FALLBACK_SIZE = 20;
const GAP = 2;
const MAX_NUDGES = 24;

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .${MARKER_CLASS} {
      position: fixed;
      top: 0;
      left: 0;
      pointer-events: none;
      z-index: var(--ca-overlay-z, 9999);
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: ${FALLBACK_SIZE}px;
      height: ${FALLBACK_SIZE}px;
      padding: 0 5px;
      border-radius: ${FALLBACK_SIZE / 2}px;
      background: var(--ca-label-bg, rgba(79, 70, 229, 1));
      color: var(--ca-label-fg, #fff);
      font-family: var(--ca-label-font, ui-monospace, 'Cascadia Code', 'Fira Mono', monospace);
      font-size: var(--ca-label-font-size, 11px);
      font-weight: 600;
      line-height: 1;
      white-space: nowrap;
      box-shadow: 0 1px 4px rgba(0,0,0,0.25);
    }
    .${MARKER_CLASS}.${HIDDEN_CLASS} {
      visibility: hidden;
    }
  `;
  document.head.appendChild(style);
}

function applyVars(el: HTMLElement, vars: Record<string, string>) {
  for (const [prop, value] of Object.entries(vars)) {
    el.style.setProperty(prop, value);
  }
}

export type MarkerTarget = {
  part: AnatomyPartDefinition;
  numbers: number[];
  element: HTMLElement;
  index: number;
};

type Box = { top: number; left: number; right: number; bottom: number };

const intersect = (a: Box, b: Box): Box => ({
  top: Math.max(a.top, b.top),
  left: Math.max(a.left, b.left),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom),
});

const isEmpty = (box: Box) => box.right <= box.left || box.bottom <= box.top;

const contains = (outer: Box, inner: Box) =>
  inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom;

const overlaps = (a: Box, b: Box) =>
  a.left < b.right + GAP && b.left < a.right + GAP && a.top < b.bottom + GAP && b.top < a.bottom + GAP;

const CLIPPING = /(hidden|clip|scroll|auto)/;
const PAINT_CONTAINMENT = /\b(paint|content|strict)\b/;

/**
 * Whether an element clips what it contains. `<body>` doesn't when its
 * overflow is handed to the viewport, which happens while `<html>` keeps
 * `overflow: visible`, even though its computed style still says `hidden`.
 */
function clips(el: Element, style: CSSStyleDeclaration): boolean {
  if (style.display === 'inline' || style.display === 'contents') return false;
  if (el === document.body) {
    const html = getComputedStyle(document.documentElement);
    if (html.overflowX === 'visible' && html.overflowY === 'visible') return false;
  }
  return (
    CLIPPING.test(style.overflowX) || CLIPPING.test(style.overflowY) || PAINT_CONTAINMENT.test(style.contain ?? '')
  );
}

/** The padding box, where a container clips: its borders and scrollbars don't show content. */
function clipBox(el: Element): Box {
  const rect = el.getBoundingClientRect();
  // jsdom and SVG elements report no client or offset size: fall back to the border box.
  if (!(el instanceof HTMLElement) || el.offsetWidth === 0 || el.offsetHeight === 0) {
    return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
  }
  // Client sizes ignore transforms, the rect doesn't: scale them to match.
  // Offset sizes are rounded: within a pixel, the rect only differs by that rounding.
  const sx = Math.abs(rect.width - el.offsetWidth) < 1 ? 1 : rect.width / el.offsetWidth;
  const sy = Math.abs(rect.height - el.offsetHeight) < 1 ? 1 : rect.height / el.offsetHeight;
  const left = rect.left + el.clientLeft * sx;
  const top = rect.top + el.clientTop * sy;
  return { left, top, right: left + el.clientWidth * sx, bottom: top + el.clientHeight * sy };
}

function isShown(element: HTMLElement, rect: DOMRect): boolean {
  if (rect.width <= 0 && rect.height <= 0) return false;
  if (typeof element.checkVisibility !== 'function') return true;
  return element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
}

function isContents(el: HTMLElement): boolean {
  return getComputedStyle(el).display === 'contents';
}

// Touch the class only when it changes: every write is a mutation and a style recalc.
const hide = (el: HTMLElement) => {
  if (!el.classList.contains(HIDDEN_CLASS)) el.classList.add(HIDDEN_CLASS);
};

type Badge = { el: HTMLDivElement; target: MarkerTarget; transform: string; clipPath: string };

export class AnatomyMarkers {
  private badges: Badge[] = [];
  private loopId: number | null = null;
  private onScreen = true;
  private layout: number[] = [];
  /** The ancestors that clipped a part at the last placement, watched by the loop. */
  private clippers: Element[] = [];
  private vars: Record<string, string>;
  private options: MarkerOptions;
  private root: HTMLElement;
  /** Outside `<body>` (a dialog, a popover), the probe tells where the badges' 0, 0 is. */
  private probe: HTMLElement | null = null;
  private visibility: IntersectionObserver | null;

  constructor(root: HTMLElement, vars: Record<string, string> = {}, options: MarkerOptions = {}) {
    this.root = root;
    this.vars = vars;
    this.options = options;
    this.visibility =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entries) => {
            // A `display: contents` root has no box, so it never intersects: its parts decide.
            this.onScreen = entries[entries.length - 1].isIntersecting || isContents(this.root);
            if (this.onScreen) {
              this.start();
            } else {
              this.stop();
              this.position();
            }
          })
        : null;
    injectStyles();
  }

  render(targets: MarkerTarget[]): void {
    this.clear();
    const host = layerFor(this.root);
    if (host !== document.body && targets.length > 0) this.probe = createProbe(host);
    this.badges = targets.map((target) => {
      const el = document.createElement('div');
      el.className = `${MARKER_CLASS} ${HIDDEN_CLASS}`;
      if (this.options.className) el.className += ` ${this.options.className}`;
      el.setAttribute(MARKER_ATTRIBUTE, '');
      el.setAttribute('aria-hidden', 'true');
      applyVars(el, this.vars);

      const ctx: MarkerRenderContext = {
        part: target.part,
        element: target.element,
        index: target.index,
        number: target.numbers[0],
        numbers: target.numbers,
      };
      const custom = this.options.renderMarker?.(ctx);
      if (typeof custom === 'string') el.textContent = custom;
      else if (custom instanceof Node) el.appendChild(custom);
      else el.textContent = target.numbers.join(', ');

      host.appendChild(el);
      return { el, target, transform: '', clipPath: '' };
    });
    this.position();
    if (this.badges.length === 0) return;
    this.visibility?.observe(this.root);
    this.start();
  }

  setVars(vars: Record<string, string>): void {
    this.vars = vars;
    this.badges.forEach((badge) => {
      badge.el.removeAttribute('style');
      badge.transform = '';
      badge.clipPath = '';
      applyVars(badge.el, vars);
    });
    this.position();
  }

  clear(): void {
    this.stop();
    this.visibility?.disconnect();
    this.badges.forEach(({ el }) => el.remove());
    this.badges = [];
    this.probe?.remove();
    this.probe = null;
    this.layout = [];
    this.clippers = [];
  }

  destroy(): void {
    this.clear();
  }

  private start(): void {
    if (this.loopId !== null || !this.onScreen || this.badges.length === 0) return;
    this.loopId = requestAnimationFrame(this.tick);
  }

  private stop(): void {
    if (this.loopId !== null) cancelAnimationFrame(this.loopId);
    this.loopId = null;
  }

  private tick = (): void => {
    this.loopId = requestAnimationFrame(this.tick);
    if (this.layoutChanged()) this.position();
  };

  private readLayout(): number[] {
    const root = this.root.getBoundingClientRect();
    const origin = originOf(this.probe);
    const values = [innerWidth, innerHeight, root.left, root.top, root.width, root.height, origin.left, origin.top];
    this.badges.forEach(({ target }) => {
      const rect = target.element.getBoundingClientRect();
      values.push(rect.left, rect.top, rect.width, rect.height, isShown(target.element, rect) ? 1 : 0);
    });
    // A container that shrinks or moves changes what it clips, with every part in place.
    this.clippers.forEach((el) => {
      const box = clipBox(el);
      values.push(box.left, box.top, box.right, box.bottom);
    });
    return values;
  }

  private layoutChanged(): boolean {
    const next = this.readLayout();
    const changed = next.length !== this.layout.length || next.some((value, i) => value !== this.layout[i]);
    this.layout = next;
    return changed;
  }

  /**
   * The root's box. With none (`display: contents`, or no height while its
   * parts are positioned), the root clips nothing: its parts' ancestors decide.
   */
  private rootBox(viewport: Box): Box {
    const rect = this.root.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 ? rect : viewport;
  }

  position(): void {
    const viewport: Box = { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
    const rootArea = intersect(viewport, this.rootBox(viewport));
    const origin = originOf(this.probe);
    const clipCache = new Map<Element, Box | null>();
    const clipOf = (el: Element): Box | null => {
      if (!clipCache.has(el)) clipCache.set(el, clips(el, getComputedStyle(el)) ? clipBox(el) : null);
      return clipCache.get(el)!;
    };
    const visibleArea = (element: HTMLElement): Box => {
      let area = rootArea;
      for (let el = parentOf(element); el && el !== document.documentElement; el = parentOf(el)) {
        const clip = clipOf(el);
        if (clip) area = intersect(area, clip);
      }
      return area;
    };

    // Read everything first, then write: a read after a write forces a style recalc per badge.
    const measured = this.badges.map((badge) => {
      const rect = badge.target.element.getBoundingClientRect();
      return {
        badge,
        rect,
        area: visibleArea(badge.target.element),
        shown: isShown(badge.target.element, rect),
        width: badge.el.offsetWidth || FALLBACK_SIZE,
        height: badge.el.offsetHeight || FALLBACK_SIZE,
      };
    });

    const placed: Box[] = [];

    measured.forEach(({ badge, rect, area, shown, width, height }) => {
      const { el } = badge;
      if (!shown || isEmpty(intersect(rect, area))) {
        hide(el);
        return;
      }

      const at = (left: number, top: number): Box => ({ left, top, right: left + width, bottom: top + height });
      const clamp = (box: Box): Box =>
        at(
          Math.min(Math.max(box.left, area.left), Math.max(area.left, area.right - width)),
          Math.min(Math.max(box.top, area.top), Math.max(area.top, area.bottom - height))
        );
      const free = (box: Box) => !placed.some((other) => overlaps(box, other));

      const outside = [
        at(rect.left - width, rect.top - height),
        at(rect.right, rect.top - height),
        at(rect.left - width, rect.bottom),
        at(rect.right, rect.bottom),
      ];
      const centered = [
        at(rect.left - width / 2, rect.top - height / 2),
        at(rect.right - width / 2, rect.top - height / 2),
        at(rect.left - width / 2, rect.bottom - height / 2),
        at(rect.right - width / 2, rect.bottom - height / 2),
      ];
      const clamped = centered.map(clamp);

      let box =
        [...outside, ...centered].find((candidate) => contains(area, candidate) && free(candidate)) ??
        clamped.find(free);
      if (!box) {
        let nudged = clamped[0];
        for (let i = 0; i < MAX_NUDGES && !free(nudged); i++) {
          const next = at(nudged.left + width + GAP, nudged.top);
          if (next.right > area.right) break;
          nudged = next;
        }
        box = free(nudged) ? nudged : clamped[0];
      }

      const visible = intersect(box, area);
      if (isEmpty(visible)) {
        hide(el);
        return;
      }
      placed.push(box);

      const transform = `translate(${box.left - origin.left}px, ${box.top - origin.top}px)`;
      const clipPath =
        visible.top > box.top ||
        visible.left > box.left ||
        visible.right < box.right ||
        visible.bottom < box.bottom
          ? `inset(${visible.top - box.top}px ${box.right - visible.right}px ${box.bottom - visible.bottom}px ${visible.left - box.left}px)`
          : '';
      if (transform !== badge.transform) el.style.transform = badge.transform = transform;
      if (clipPath !== badge.clipPath) el.style.clipPath = badge.clipPath = clipPath;
      if (el.classList.contains(HIDDEN_CLASS)) el.classList.remove(HIDDEN_CLASS);
    });

    this.clippers = [...clipCache].filter(([, box]) => box !== null).map(([el]) => el);
    this.layout = this.readLayout();
  }
}
