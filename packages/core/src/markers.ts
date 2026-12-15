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

function parentOf(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const rootNode = el.getRootNode();
  return rootNode instanceof ShadowRoot ? rootNode.host : null;
}

function isShown(element: HTMLElement, rect: DOMRect): boolean {
  if (rect.width <= 0 && rect.height <= 0) return false;
  if (typeof element.checkVisibility !== 'function') return true;
  return element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
}

type Badge = { el: HTMLDivElement; target: MarkerTarget };

export class AnatomyMarkers {
  private badges: Badge[] = [];
  private loopId: number | null = null;
  private onScreen = true;
  private layout: number[] = [];
  private vars: Record<string, string>;
  private options: MarkerOptions;
  private root: HTMLElement;
  private visibility: IntersectionObserver | null;

  constructor(root: HTMLElement, vars: Record<string, string> = {}, options: MarkerOptions = {}) {
    this.root = root;
    this.vars = vars;
    this.options = options;
    this.visibility =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entries) => {
            this.onScreen = entries[entries.length - 1].isIntersecting;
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
        number: target.numbers[0],
        numbers: target.numbers,
      };
      const custom = this.options.renderMarker?.(ctx);
      if (typeof custom === 'string') el.textContent = custom;
      else if (custom instanceof Node) el.appendChild(custom);
      else el.textContent = target.numbers.join(', ');

      document.body.appendChild(el);
      return { el, target };
    });
    this.position();
    if (this.badges.length === 0) return;
    this.visibility?.observe(this.root);
    this.start();
  }

  setVars(vars: Record<string, string>): void {
    this.vars = vars;
    this.badges.forEach(({ el }) => {
      el.removeAttribute('style');
      applyVars(el, vars);
    });
    this.position();
  }

  clear(): void {
    this.stop();
    this.visibility?.disconnect();
    this.badges.forEach(({ el }) => el.remove());
    this.badges = [];
    this.layout = [];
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
    const values = [innerWidth, innerHeight, root.left, root.top, root.width, root.height];
    this.badges.forEach(({ target }) => {
      const rect = target.element.getBoundingClientRect();
      values.push(rect.left, rect.top, rect.width, rect.height, isShown(target.element, rect) ? 1 : 0);
    });
    return values;
  }

  private layoutChanged(): boolean {
    const next = this.readLayout();
    const changed = next.length !== this.layout.length || next.some((value, i) => value !== this.layout[i]);
    this.layout = next;
    return changed;
  }

  position(): void {
    this.layout = this.readLayout();
    const viewport: Box = { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
    const rootArea = intersect(viewport, this.root.getBoundingClientRect());
    const clips = new Map<Element, Box | null>();
    const clipOf = (el: Element): Box | null => {
      if (!clips.has(el)) {
        const style = getComputedStyle(el);
        clips.set(
          el,
          CLIPPING.test(style.overflowX) || CLIPPING.test(style.overflowY) ? el.getBoundingClientRect() : null
        );
      }
      return clips.get(el)!;
    };
    const visibleArea = (element: HTMLElement): Box => {
      let area = rootArea;
      for (let el = parentOf(element); el && el !== document.documentElement; el = parentOf(el)) {
        const clip = clipOf(el);
        if (clip) area = intersect(area, clip);
      }
      return area;
    };

    const placed: Box[] = [];

    this.badges.forEach(({ el, target }) => {
      const rect = target.element.getBoundingClientRect();
      const area = visibleArea(target.element);
      if (!isShown(target.element, rect) || isEmpty(intersect(rect, area))) {
        el.classList.add(HIDDEN_CLASS);
        return;
      }

      const width = el.offsetWidth || FALLBACK_SIZE;
      const height = el.offsetHeight || FALLBACK_SIZE;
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
