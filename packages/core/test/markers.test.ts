import { describe, it, expect, beforeEach } from 'vitest';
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
const texts = () => markers().map((m) => m.textContent);

function boxOf(marker: HTMLElement) {
  const [, x, y] = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(marker.style.transform) ?? [];
  return { left: Number(x), top: Number(y), right: Number(x) + 20, bottom: Number(y) + 20 };
}

describe('markers', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.getElementById('ca-marker-styles')?.remove();
  });

  it('are off by default', () => {
    const { root, panel } = mountSlider();
    const c = createController({ root, panel });
    expect(markers()).toHaveLength(0);
    expect(panel.querySelector('[data-anatomy-number]')).toBeNull();
    c.destroy();
  });

  it('number the parts in the order of `parts`, not the DOM', () => {
    const { root } = mountSlider();
    const c = createController({
      root,
      markers: true,
      parts: [
        { id: 'thumb', name: 'Thumb' },
        { id: 'fill', name: 'Fill' },
        { id: 'track', name: 'Track' },
      ],
    });
    expect(texts()).toEqual(['1', '2', '3']);
    c.destroy();
  });

  it('number the parts in the order of the panel entries without `parts`', () => {
    const { root, panel } = mountSlider();
    const c = createController({ root, panel, markers: true });
    expect(texts()).toEqual(['1', '2', '3', '3']);
    expect(
      Array.from(panel.querySelectorAll<HTMLElement>('[data-anatomy-item]')).map(
        (el) => el.dataset.anatomyNumber
      )
    ).toEqual(['1', '2', '3']);
    c.destroy();
  });

  it('number auto-discovered parts in DOM order without `parts` or a panel', () => {
    const { root } = mountSlider();
    const c = createController({ root, markers: true });
    expect(texts()).toEqual(['1', '2', '3', '4', '4']);
    c.destroy();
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
    expect(texts()).toEqual(['1', '2', '3.1', '3.2']);
    markers().forEach((m) => expect(m.classList.contains('custom')).toBe(true));
    c.destroy();
  });

  it('sit on a corner of their part, nudged apart when they would overlap', () => {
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
    expect(track).toMatchObject({ left: 10, top: 80 });
    expect(fill).toMatchObject({ left: 370, top: 80 });
    c.destroy();
  });

  it('hide the marker of a part outside the root', () => {
    const { root, panel, part } = mountSlider();
    setRect(part('thumb'), { top: 300, left: 190, width: 40, height: 40 });
    const c = createController({ root, panel, markers: true });
    const thumb = markers().find((m) => m.textContent === '1')!;
    expect(thumb.classList.contains('ca-marker--hidden')).toBe(true);
    expect(visibleMarkers()).toHaveLength(3);
    c.destroy();
  });

  it('hide the marker of a part clipped by an ancestor that hides its overflow', () => {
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

  it('clip a marker that crosses the edge of the root', () => {
    const { root, part } = mountSlider();
    setRect(part('track'), { top: 0, left: 0, width: 400, height: 20 });
    const c = createController({ root, markers: true, parts: [{ id: 'track', name: 'Track' }] });
    const [track] = markers();
    expect(track.classList.contains('ca-marker--hidden')).toBe(false);
    expect(track.style.clipPath).toBe('inset(10px 0px 0px 10px)');
    c.destroy();
  });

  it('follow their part when its style changes', async () => {
    const { root, part } = mountSlider();
    const c = createController({ root, markers: true, parts: [{ id: 'thumb', name: 'Thumb' }] });
    expect(boxOf(markers()[0])).toMatchObject({ left: 180, top: 70 });

    setRect(part('thumb'), { top: 80, left: 250, width: 40, height: 40 });
    (part('thumb') as HTMLElement).style.left = '250px';
    await Promise.resolve();
    await raf();

    expect(boxOf(markers()[0])).toMatchObject({ left: 240, top: 70 });
    c.destroy();
  });

  it('are removed, with the panel numbers, on destroy', () => {
    const { root, panel } = mountSlider();
    const c = createController({ root, panel, markers: true });
    c.destroy();
    expect(markers()).toHaveLength(0);
    expect(panel.querySelector('[data-anatomy-number]')).toBeNull();
  });
});
