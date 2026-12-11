import type { AnatomyPartDefinition, MarkerOptions, MarkerRenderContext } from './types.js';


const MARKER_CLASS = 'ca-marker';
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
  number: number;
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

const overlaps = (a: Box, b: Box) =>
  a.left < b.right + GAP && b.left < a.right + GAP && a.top < b.bottom + GAP && b.top < a.bottom + GAP;

const CLIPPING = /(hidden|clip|scroll|auto)/;

function parentOf(el: Element): Element | null {
  if (el.parentElement) return el.parentElement;
  const rootNode = el.getRootNode();
  return rootNode instanceof ShadowRoot ? rootNode.host : null;
}

function visibleArea(element: HTMLElement, root: HTMLElement): Box {
  let area: Box = root.getBoundingClientRect();
  for (let el = parentOf(element); el && el !== root; el = parentOf(el)) {
    const style = getComputedStyle(el);
    if (CLIPPING.test(style.overflowX) || CLIPPING.test(style.overflowY)) {
      area = intersect(area, el.getBoundingClientRect());
    }
  }
  return area;
}

type Badge = { el: HTMLDivElement; target: MarkerTarget };

export class AnatomyMarkers {
  private badges: Badge[] = [];
  private rafId: number | null = null;
  private vars: Record<string, string>;
  private options: MarkerOptions;
  private root: HTMLElement;

  constructor(root: HTMLElement, vars: Record<string, string> = {}, options: MarkerOptions = {}) {
    this.root = root;
    this.vars = vars;
    this.options = options;
    injectStyles();
  }

  render(targets: MarkerTarget[]): void {
    this.clear();
    this.badges = targets.map((target) => {
      const el = document.createElement('div');
      el.className = `${MARKER_CLASS} ${HIDDEN_CLASS}`;
      if (this.options.className) el.className += ` ${this.options.className}`;
      el.setAttribute('aria-hidden', 'true');
      applyVars(el, this.vars);

      const ctx: MarkerRenderContext = {
        part: target.part,
        element: target.element,
        index: target.index,
        number: target.number,
      };
      const custom = this.options.renderMarker?.(ctx);
      if (typeof custom === 'string') el.textContent = custom;
      else if (custom instanceof Node) el.appendChild(custom);
      else el.textContent = String(target.number);

      document.body.appendChild(el);
      return { el, target };
    });
    this.position();
  }

  setVars(vars: Record<string, string>): void {
    this.vars = vars;
    this.badges.forEach(({ el }) => {
      el.removeAttribute('style');
      applyVars(el, vars);
    });
    this.position();
  }

  reposition(): void {
    if (this.badges.length === 0 || this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.position();
    });
  }

  clear(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.badges.forEach(({ el }) => el.remove());
    this.badges = [];
  }

  destroy(): void {
    this.clear();
  }

  position(): void {
    const placed: Box[] = [];

    this.badges.forEach(({ el, target }) => {
      const rect = target.element.getBoundingClientRect();
      const area = visibleArea(target.element, this.root);
      const hasBox = rect.width > 0 || rect.height > 0;
      if (!hasBox || isEmpty(intersect(rect, area))) {
        el.classList.add(HIDDEN_CLASS);
        return;
      }

      const width = el.offsetWidth || FALLBACK_SIZE;
      const height = el.offsetHeight || FALLBACK_SIZE;
      const at = (x: number, y: number): Box => ({
        left: x - width / 2,
        top: y - height / 2,
        right: x + width / 2,
        bottom: y + height / 2,
      });

      const corners = [
        at(rect.left, rect.top),
        at(rect.right, rect.top),
        at(rect.left, rect.bottom),
        at(rect.right, rect.bottom),
      ];
      let box = corners.find((corner) => !placed.some((other) => overlaps(corner, other)));
      if (!box) {
        box = corners[0];
        for (let i = 0; i < MAX_NUDGES && placed.some((other) => overlaps(box!, other)); i++) {
          box = { ...box, left: box.left + width + GAP, right: box.right + width + GAP };
        }
      }

      const visible = intersect(box, area);
      if (isEmpty(visible)) {
        el.classList.add(HIDDEN_CLASS);
        return;
      }
      placed.push(box);

      el.style.transform = `translate(${box.left}px, ${box.top}px)`;
      el.style.clipPath =
        visible.top > box.top ||
        visible.left > box.left ||
        visible.right < box.right ||
        visible.bottom < box.bottom
          ? `inset(${visible.top - box.top}px ${box.right - visible.right}px ${box.bottom - visible.bottom}px ${visible.left - box.left}px)`
          : '';
      el.classList.remove(HIDDEN_CLASS);
    });
  }
}
