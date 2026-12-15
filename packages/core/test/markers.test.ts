import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createController } from '../src/controller.js';

const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)));

type Rect = { top: number; left: number; width: number; height: number };

function setRect(el: Element, { top, left, width, height }: Rect) {
  el.getBoundingClientRect = () =>
    ({
      top,
      left,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON() {},
    }) as DOMRect;
}

function mountSlider() {
  document.body.innerHTML = `
    <div id="root">
      <div data-part="track"><div data-part="fill"></div></div>
      <div data-part="thumb"></div>
      <span data-part="mark"></span>
      <span data-part="mark"></span>
    </div>
    <div id="panel">
      <div data-anatomy-item="thumb"></div>
      <div data-anatomy-item="track"></div>
      <div data-anatomy-item="mark"></div>
    </div>
  `;
  const root = document.getElementById('root')!;
  const part = (id: string, i = 0) => root.querySelectorAll(`[data-part="${id}"]`)[i]!;
  setRect(root, { top: 0, left: 0, width: 400, height: 200 });
  setRect(part('track'), { top: 90, left: 20, width: 360, height: 20 });
  setRect(part('fill'), { top: 90, left: 20, width: 180, height: 20 });
  setRect(part('thumb'), { top: 80, left: 190, width: 40, height: 40 });
  setRect(part('mark', 0), { top: 140, left: 60, width: 4, height: 8 });
  setRect(part('mark', 1), { top: 140, left: 300, width: 4, height: 8 });
  return { root, panel: document.getElementById('panel')!, part };
}

const markers = () => Array.from(document.querySelectorAll<HTMLElement>('.ca-marker'));
const visibleMarkers = () => markers().filter((m) => !m.classList.contains('ca-marker--hidden'));
const isHidden = (marker: HTMLElement) => marker.classList.contains('ca-marker--hidden');

function boxOf(marker: HTMLElement) {
  const [, x, y = '0'] = /translate\(([-\d.]+)px(?:, ([-\d.]+)px)?\)/.exec(marker.style.transform) ?? [];
  return { left: Number(x), top: Number(y), right: Number(x) + 20, bottom: Number(y) + 20 };
}

function recordNumbers() {
  const numbers = new Map<Element, number[]>();
  return {
    numbers,
    renderMarker: ({ element, numbers: all }: { element: HTMLElement; numbers: number[] }) => {
      numbers.set(element, all);
      const span = document.createElement('span');
      span.textContent = all.join(', ');
      return span;
    },
  };
}

class IntersectionObserverStub {
  static last: IntersectionObserverStub | null = null;
  constructor(public callback: (entries: { isIntersecting: boolean }[]) => void) {
    IntersectionObserverStub.last = this;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('markers', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.getElementById('ca-marker-styles')?.remove();
  });

  afterEach(() => {
    // @ts-expect-error test stub
    delete globalThis.IntersectionObserver;
    IntersectionObserverStub.last = null;
  });

  it('are off by default', () => {
    const { root, panel } = mountSlider();
    const c = createController({ root, panel });
    expect(markers()).toHaveLength(0);
    expect(panel.querySelector('[data-anatomy-number]')).toBeNull();
    c.destroy();
  });

  it('number each element in the order of `parts`, not the DOM', () => {
    const { root, part } = mountSlider();
    const record = recordNumbers();
    const c = createController({
      root,
      markers: { renderMarker: record.renderMarker },
      parts: [
        { id: 'thumb', name: 'Thumb' },
        { id: 'fill', name: 'Fill' },
        { id: 'track', name: 'Track' },
      ],
    });
    expect(record.numbers.get(part('thumb'))).toEqual([1]);
    expect(record.numbers.get(part('fill'))).toEqual([2]);
    expect(record.numbers.get(part('track'))).toEqual([3]);
    expect(record.numbers.has(part('mark', 0))).toBe(false);
    c.destroy();
  });

  it('number each element in the order of the panel entries without `parts`', () => {
    const { root, panel, part } = mountSlider();
    const record = recordNumbers();
    const c = createController({ root, panel, markers: { renderMarker: record.renderMarker } });
    expect(record.numbers.get(part('thumb'))).toEqual([1]);
    expect(record.numbers.get(part('track'))).toEqual([2]);
    expect(record.numbers.get(part('mark', 0))).toEqual([3]);
    expect(record.numbers.get(part('mark', 1))).toEqual([3]);
    expect(record.numbers.has(part('fill'))).toBe(false);
    expect(
      Array.from(panel.querySelectorAll<HTMLElement>('[data-anatomy-item]')).map(
        (el) => el.dataset.anatomyNumber
      )
    ).toEqual(['1', '2', '3']);
    c.destroy();
  });

  it('number auto-discovered parts in DOM order without `parts` or a panel', () => {
    const { root, part } = mountSlider();
    const record = recordNumbers();
    const c = createController({ root, markers: { renderMarker: record.renderMarker } });
    expect(record.numbers.get(part('track'))).toEqual([1]);
    expect(record.numbers.get(part('fill'))).toEqual([2]);
    expect(record.numbers.get(part('thumb'))).toEqual([3]);
    expect(record.numbers.get(part('mark', 0))).toEqual([4]);
    expect(record.numbers.get(part('mark', 1))).toEqual([4]);
    c.destroy();
  });

  it('show every number of an element with several part names', () => {
    document.body.innerHTML = '<div id="root"><div id="host"></div></div>';
    const root = document.getElementById('root')!;
    const shadow = document.getElementById('host')!.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<div part="tab selected"></div><div part="tab"></div>';
    const [selected, other] = Array.from(shadow.querySelectorAll('div'));
    const record = recordNumbers();
    const c = createController({
      root,
      shadowParts: true,
      parts: [
        { id: 'tab', name: 'Tab' },
        { id: 'selected', name: 'Selected' },
      ],
      markers: { renderMarker: record.renderMarker },
    });
    expect(record.numbers.get(selected)).toEqual([1, 2]);
    expect(record.numbers.get(other)).toEqual([1]);
    c.destroy();

    const plain = createController({
      root,
      shadowParts: true,
      parts: [
        { id: 'tab', name: 'Tab' },
        { id: 'selected', name: 'Selected' },
      ],
      markers: true,
    });
    expect(markers().map((m) => m.textContent).sort()).toEqual(['1', '1, 2']);
    plain.destroy();
  });

  it('give every element of a shared part the same number', () => {
    const { root, panel } = mountSlider();
    const c = createController({ root, panel, markers: true });
    expect(markers().filter((m) => m.textContent === '3')).toHaveLength(2);
    c.destroy();
  });

  it('are hidden from assistive technology and never take the pointer', () => {
    const { root, panel } = mountSlider();
    const c = createController({ root, panel, markers: true });
    markers().forEach((m) => expect(m.getAttribute('aria-hidden')).toBe('true'));
    const css = document.getElementById('ca-marker-styles')!.textContent!;
    expect(css).toContain('pointer-events: none');
    c.destroy();
  });

  it('use renderMarker and className', () => {
    const { root, panel } = mountSlider();
    const c = createController({
      root,
      panel,
      markers: {
        className: 'custom',
        renderMarker: ({ number, part, index }) =>
          part.id === 'mark' ? `${number}.${index + 1}` : null,
      },
    });
    expect(markers().map((m) => m.textContent)).toEqual(['1', '2', '3.1', '3.2']);
    markers().forEach((m) => expect(m.classList.contains('custom')).toBe(true));
    c.destroy();
  });

  it('sit just outside a corner of their part, on another corner when two would overlap', () => {
    const { root, part } = mountSlider();
    setRect(part('fill'), { top: 90, left: 20, width: 360, height: 20 });
    const c = createController({
      root,
      markers: true,
      parts: [
        { id: 'track', name: 'Track' },
        { id: 'fill', name: 'Fill' },
      ],
    });
    const [track, fill] = markers().map(boxOf);
    expect(track).toMatchObject({ left: 0, top: 70 });
    expect(fill).toMatchObject({ left: 380, top: 70 });
    c.destroy();
  });

  it('move a badge inside the visible area when no corner fits', () => {
    const { root, part } = mountSlider();
    setRect(part('track'), { top: 0, left: 0, width: 400, height: 20 });
    const c = createController({ root, markers: true, parts: [{ id: 'track', name: 'Track' }] });
    const [track] = markers();
    expect(isHidden(track)).toBe(false);
    expect(boxOf(track)).toMatchObject({ left: 0, top: 0 });
    expect(track.style.clipPath).toBe('');
    c.destroy();
  });

  it('keep the number of a visible part when every corner is taken', () => {
    document.body.innerHTML = `
      <div id="root">
        <div data-part="a"></div><div data-part="b"></div><div data-part="c"></div>
        <div data-part="d"></div><div data-part="e"></div>
      </div>`;
    const root = document.getElementById('root')!;
    setRect(root, { top: 0, left: 0, width: 60, height: 60 });
    root.querySelectorAll('[data-part]').forEach((el) => setRect(el, { top: 20, left: 20, width: 20, height: 20 }));
    const c = createController({ root, markers: true });
    expect(visibleMarkers()).toHaveLength(5);
    expect(boxOf(markers()[4])).toMatchObject({ left: 10, top: 10 });
    c.destroy();
  });

  it('hide the marker of a part outside the root', () => {
    const { root, panel, part } = mountSlider();
    setRect(part('thumb'), { top: 300, left: 190, width: 40, height: 40 });
    const c = createController({ root, panel, markers: true });
    const thumb = markers().find((m) => m.textContent === '1')!;
    expect(isHidden(thumb)).toBe(true);
    expect(visibleMarkers()).toHaveLength(3);
    c.destroy();
  });

  it('hide the marker of a part hidden with visibility or opacity', () => {
    const { root, panel, part } = mountSlider();
    (part('thumb') as HTMLElement).checkVisibility = () => false;
    const c = createController({ root, panel, markers: true });
    const thumb = markers().find((m) => m.textContent === '1')!;
    expect(isHidden(thumb)).toBe(true);
    c.destroy();
  });

  it('hide the marker of a part clipped by an ancestor inside the root', () => {
    document.body.innerHTML = `
      <div id="root">
        <div id="scroller" style="overflow: hidden">
          <div data-part="row"></div>
        </div>
      </div>`;
    const root = document.getElementById('root')!;
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(document.getElementById('scroller')!, { top: 0, left: 0, width: 400, height: 100 });
    setRect(root.querySelector('[data-part="row"]')!, { top: 150, left: 0, width: 400, height: 40 });
    const c = createController({ root, markers: true });
    expect(visibleMarkers()).toHaveLength(0);
    c.destroy();
  });

  it('hide the marker of a part clipped by a container above the root', () => {
    document.body.innerHTML = `
      <div id="scroller" style="overflow: auto">
        <div id="root"><div data-part="row"></div></div>
      </div>`;
    const root = document.getElementById('root')!;
    setRect(document.getElementById('scroller')!, { top: 0, left: 0, width: 400, height: 150 });
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(root.querySelector('[data-part="row"]')!, { top: 200, left: 0, width: 400, height: 40 });
    const c = createController({ root, markers: true });
    expect(visibleMarkers()).toHaveLength(0);
    c.destroy();
  });

  it("don't clip to the body when its overflow belongs to the viewport", () => {
    document.body.innerHTML = '<div id="root"><div data-part="row"></div></div>';
    document.body.style.overflowX = 'hidden';
    const root = document.getElementById('root')!;
    setRect(document.body, { top: -500, left: 0, width: 400, height: 600 });
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(root.querySelector('[data-part="row"]')!, { top: 200, left: 40, width: 300, height: 40 });
    const c = createController({ root, markers: true });
    expect(visibleMarkers()).toHaveLength(1);
    c.destroy();

    document.documentElement.style.overflow = 'hidden';
    const clipped = createController({ root, markers: true });
    expect(visibleMarkers()).toHaveLength(0);
    clipped.destroy();
    document.documentElement.style.overflow = '';
    document.body.removeAttribute('style');
  });

  it('hide the marker of a part when its clipping container shrinks', async () => {
    document.body.innerHTML = `
      <div id="root"><div id="pane" style="overflow: hidden"><div data-part="row"></div></div></div>`;
    const root = document.getElementById('root')!;
    const pane = document.getElementById('pane')!;
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(pane, { top: 0, left: 0, width: 400, height: 400 });
    setRect(root.querySelector('[data-part="row"]')!, { top: 200, left: 40, width: 300, height: 40 });
    const c = createController({ root, markers: true });
    expect(visibleMarkers()).toHaveLength(1);

    setRect(pane, { top: 0, left: 0, width: 400, height: 100 });
    await raf();
    await raf();
    expect(visibleMarkers()).toHaveLength(0);
    c.destroy();
  });

  it('hide the marker of a slotted part clipped inside the shadow tree', () => {
    document.body.innerHTML = '<div id="root"><div id="carousel"><div data-part="slide"></div></div></div>';
    const root = document.getElementById('root')!;
    const carousel = document.getElementById('carousel')!;
    carousel.attachShadow({ mode: 'open' }).innerHTML =
      '<div id="viewport" style="overflow: hidden"><slot></slot></div>';
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(carousel.shadowRoot!.getElementById('viewport')!, { top: 0, left: 0, width: 100, height: 100 });
    setRect(carousel.querySelector('[data-part="slide"]')!, { top: 0, left: 200, width: 100, height: 100 });
    const c = createController({ root, markers: true });
    expect(visibleMarkers()).toHaveLength(0);
    c.destroy();
  });

  it('follow their part when it moves, with nothing changing in the DOM', async () => {
    const { root, part } = mountSlider();
    const c = createController({ root, markers: true, parts: [{ id: 'thumb', name: 'Thumb' }] });
    expect(boxOf(markers()[0])).toMatchObject({ left: 170, top: 60 });

    setRect(part('thumb'), { top: 80, left: 250, width: 40, height: 40 });
    await raf();
    await raf();

    expect(boxOf(markers()[0])).toMatchObject({ left: 230, top: 60 });
    c.destroy();
  });

  it('keep following their part after refresh()', async () => {
    const { root, part } = mountSlider();
    const c = createController({ root, markers: true, parts: [{ id: 'thumb', name: 'Thumb' }] });
    c.refresh();
    setRect(part('thumb'), { top: 80, left: 250, width: 40, height: 40 });
    await raf();
    await raf();
    expect(boxOf(markers()[0])).toMatchObject({ left: 230, top: 60 });
    c.destroy();
  });

  it('write nothing while the layout stays the same, even with the body as root', async () => {
    document.body.innerHTML = '<div data-part="a"></div>';
    setRect(document.body, { top: 0, left: 0, width: 400, height: 400 });
    setRect(document.querySelector('[data-part="a"]')!, { top: 100, left: 100, width: 40, height: 40 });
    const c = createController({ root: document.body, markers: true });
    const writes: MutationRecord[] = [];
    const observer = new MutationObserver((records) => writes.push(...records));
    observer.observe(markers()[0], { attributes: true });
    await raf();
    await raf();
    await raf();
    observer.disconnect();
    expect(writes).toHaveLength(0);
    c.destroy();
  });

  it("don't take their own badges for parts, with the body as root", async () => {
    document.body.innerHTML = '<div data-part="a"></div>';
    setRect(document.body, { top: 0, left: 0, width: 400, height: 400 });
    setRect(document.querySelector('[data-part="a"]')!, { top: 100, left: 100, width: 40, height: 40 });
    let calls = 0;
    const c = createController({
      root: document.body,
      markers: {
        renderMarker: ({ number }) => {
          // A loop would never settle: stop it so the test fails instead of hanging.
          if (++calls > 20) return null;
          const span = document.createElement('span');
          span.dataset.part = 'badge-content';
          span.textContent = String(number);
          return span;
        },
      },
    });
    await Promise.resolve();
    await raf();
    expect(calls).toBe(1);
    expect(c.getParts().map((p) => p.id)).toEqual(['a']);
    c.destroy();
  });

  it("keep discovering parts inside a page's own .ca-marker elements", () => {
    document.body.innerHTML = '<div id="root"><div class="ca-marker"><span data-part="pin"></span></div></div>';
    const root = document.getElementById('root')!;
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(root.querySelector('[data-part="pin"]')!, { top: 100, left: 100, width: 20, height: 20 });
    const c = createController({ root, markers: true });
    expect(c.getParts().map((p) => p.id)).toEqual(['pin']);
    expect(document.querySelectorAll('[data-anatomy-marker]')).toHaveLength(1);
    c.destroy();
  });

  it('live in the dialog that holds the root, so the top layer stays below them', () => {
    document.body.innerHTML = '<dialog open><div id="root"><span data-part="pin"></span></div></dialog>';
    const dialog = document.querySelector('dialog')!;
    const root = document.getElementById('root')!;
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(root.querySelector('[data-part="pin"]')!, { top: 100, left: 100, width: 20, height: 20 });
    const c = createController({ root, markers: true });
    expect(markers()[0].parentElement).toBe(dialog);
    c.destroy();
    expect(dialog.children).toHaveLength(1);
  });

  it('live in the popover that holds the root, open or not', () => {
    document.body.innerHTML = '<div popover><div id="root"><span data-part="pin"></span></div></div>';
    const root = document.getElementById('root')!;
    const c = createController({ root, markers: true });
    expect(markers()[0].parentElement).toBe(document.querySelector('[popover]'));
    c.destroy();
  });

  it('start at the corner of a dialog that holds fixed boxes, like a transformed one', async () => {
    document.body.innerHTML = '<dialog open><div id="root"><span data-part="pin"></span></div></dialog>';
    const dialog = document.querySelector('dialog')!;
    const root = document.getElementById('root')!;
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(root.querySelector('[data-part="pin"]')!, { top: 100, left: 100, width: 20, height: 20 });
    const c = createController({ root, markers: true });
    expect(boxOf(markers()[0])).toMatchObject({ left: 80, top: 80 });
    // The probe: the only element of the dialog that isn't the root or a badge.
    const probe = [...dialog.children].find((el) => el !== root && !el.hasAttribute('data-anatomy-marker'))!;
    setRect(probe, { top: 30, left: 50, width: 0, height: 0 });
    await raf();
    await raf();
    expect(boxOf(markers()[0])).toMatchObject({ left: 30, top: 50 });
    c.destroy();
    expect(dialog.children).toHaveLength(1);
  });

  it('show with a display: contents root', () => {
    document.body.innerHTML =
      '<div id="root" style="display: contents"><span data-part="a"></span><span data-part="b"></span></div>';
    const root = document.getElementById('root')!;
    setRect(root, { top: 0, left: 0, width: 0, height: 0 });
    setRect(root.querySelector('[data-part="a"]')!, { top: 100, left: 100, width: 40, height: 20 });
    setRect(root.querySelector('[data-part="b"]')!, { top: 100, left: 160, width: 40, height: 20 });
    const c = createController({ root, markers: true });
    expect(visibleMarkers()).toHaveLength(2);
    c.destroy();
  });

  it('keep following their parts with a display: contents root, which never intersects', async () => {
    // @ts-expect-error test stub
    globalThis.IntersectionObserver = IntersectionObserverStub;
    document.body.innerHTML = '<div id="root" style="display: contents"><span data-part="a"></span></div>';
    const root = document.getElementById('root')!;
    const part = root.querySelector('[data-part="a"]')!;
    setRect(part, { top: 100, left: 100, width: 40, height: 20 });
    const c = createController({ root, markers: true });
    IntersectionObserverStub.last!.callback([{ isIntersecting: false }]);
    setRect(part, { top: 100, left: 200, width: 40, height: 20 });
    await raf();
    await raf();
    expect(boxOf(markers()[0]).left).toBe(180);
    c.destroy();
  });

  it("don't shrink a container's clip box by the rounding of its offset size", () => {
    document.body.innerHTML =
      '<div id="root"><div id="pane" style="overflow: hidden"><span data-part="end"></span></div></div>';
    const root = document.getElementById('root')!;
    const pane = document.getElementById('pane')!;
    setRect(root, { top: 0, left: 0, width: 400, height: 400 });
    setRect(pane, { top: 0, left: 0, width: 100.5, height: 20 });
    for (const [key, value] of Object.entries({ offsetWidth: 101, offsetHeight: 20, clientWidth: 101, clientHeight: 20 })) {
      Object.defineProperty(pane, key, { value });
    }
    setRect(root.querySelector('[data-part="end"]')!, { top: 0, left: 95, width: 5, height: 20 });
    const c = createController({ root, markers: true });
    // Clamped to the right edge of the padding box: 101 - 20, not 100.5 - 20.
    expect(boxOf(markers()[0]).left).toBe(81);
    c.destroy();
  });

  it('pause while the root is off screen', async () => {
    // @ts-expect-error test stub
    globalThis.IntersectionObserver = IntersectionObserverStub;
    const { root, part } = mountSlider();
    const c = createController({ root, markers: true, parts: [{ id: 'thumb', name: 'Thumb' }] });
    const io = IntersectionObserverStub.last!;

    io.callback([{ isIntersecting: false }]);
    setRect(part('thumb'), { top: 80, left: 250, width: 40, height: 40 });
    await raf();
    await raf();
    expect(boxOf(markers()[0])).toMatchObject({ left: 170, top: 60 });

    io.callback([{ isIntersecting: true }]);
    await raf();
    await raf();
    expect(boxOf(markers()[0])).toMatchObject({ left: 230, top: 60 });
    c.destroy();
  });

  it('stay in place when the theme changes', () => {
    const { root, panel } = mountSlider();
    const c = createController({ root, panel, markers: true });
    const before = markers().map((m) => m.style.transform);
    c.setTheme({ accent: '#0d9488' });
    expect(markers().map((m) => m.style.transform)).toEqual(before);
    expect(visibleMarkers()).toHaveLength(4);
    c.destroy();
  });

  it('are removed, with the panel numbers, on destroy', () => {
    const { root, panel } = mountSlider();
    const c = createController({ root, panel, markers: true });
    c.destroy();
    expect(markers()).toHaveLength(0);
    expect(panel.querySelector('[data-anatomy-number]')).toBeNull();
  });

  it("leave the panel's own data-anatomy-number alone when markers are off", () => {
    const { root, panel } = mountSlider();
    const entry = panel.querySelector<HTMLElement>('[data-anatomy-item]')!;
    entry.dataset.anatomyNumber = '42';
    const c = createController({ root, panel });
    c.destroy();
    expect(entry.dataset.anatomyNumber).toBe('42');
  });
});
