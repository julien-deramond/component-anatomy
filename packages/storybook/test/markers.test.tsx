// @vitest-environment jsdom
/**
 * Numbered markers in the addon: whether the decorator turns them on, and
 * whether the table shows the numbers core gives the canvas badges.
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { createAnatomy } from '@component-anatomy/core';
import type { AnatomyPartDefinition } from '@component-anatomy/core';

import { AnatomyTable } from '../src/AnatomyTable.js';
import { MARKERS_ATTRIBUTE } from '../src/constants.js';
import { blockMarkers, markerNumber, markerOrder, markersFor } from '../src/markers.js';

const FIELD = `
  <label>
    <span data-part="label">Email</span>
    <span data-part="container">
      <span data-part="leading-icon">@</span>
      <input data-part="input" />
    </span>
    <span data-part="hint">We never share your email.</span>
  </label>
`;

const TABS = `
  <div data-part="tablist">
    <button data-part="tab">Overview</button>
    <button data-part="tab">Specs</button>
    <div data-part="indicator"></div>
  </div>
  <div data-part="tabpanel">Content</div>
`;

function mount(html: string) {
  document.body.innerHTML = `<div id="root">${html}</div>`;
  return document.getElementById('root')!;
}

/** The table's entries, rendered into the document. */
function renderTable(props: React.ComponentProps<typeof AnatomyTable>) {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<AnatomyTable {...props} />);
  document.body.appendChild(host);
  return Array.from(host.querySelectorAll<HTMLElement>('li'));
}

/**
 * Mounts a core controller with markers over `root` and records the number
 * each part's badge shows, the way the decorator mounts it.
 */
function canvasNumbers(root: HTMLElement, parts?: AnatomyPartDefinition[]) {
  const numbers = new Map<string, Set<number>>();
  const controller = createAnatomy({
    root,
    parts,
    markers: {
      renderMarker: ({ part, number }) => {
        if (!numbers.has(part.id)) numbers.set(part.id, new Set());
        numbers.get(part.id)!.add(number);
        return null;
      },
    },
  });
  return { controller, numbers };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('markersFor', () => {
  it('follows `parameters.anatomy.markers`, off by default', () => {
    const canvas = mount(FIELD);
    expect(markersFor(canvas, {})).toBe(false);
    expect(markersFor(canvas, { markers: false })).toBe(false);
    expect(markersFor(canvas, { markers: true })).toBe(true);
  });

  it('lets an `<Anatomy markers>` wrapper around the canvas override the parameter', () => {
    document.body.innerHTML = `
      <div class="ca-anatomy" ${MARKERS_ATTRIBUTE}="true"><div id="on"></div></div>
      <div class="ca-anatomy" ${MARKERS_ATTRIBUTE}="false"><div id="off"></div></div>
      <div class="ca-anatomy"><div id="unset"></div></div>
    `;
    const canvas = (id: string) => document.getElementById(id)!;
    expect(markersFor(canvas('on'), { markers: false })).toBe(true);
    expect(markersFor(canvas('on'), {})).toBe(true);
    expect(markersFor(canvas('off'), { markers: true })).toBe(false);
    expect(markersFor(canvas('unset'), { markers: true })).toBe(true);
    expect(markersFor(canvas('unset'), {})).toBe(false);
  });
});

describe('blockMarkers', () => {
  it('follows the block prop when the story renders inline, as the canvas does', () => {
    expect(blockMarkers(true, { anatomy: {} })).toBe(true);
    expect(blockMarkers(false, { anatomy: { markers: true } })).toBe(false);
    expect(blockMarkers(undefined, { anatomy: { markers: true } })).toBe(true);
    expect(blockMarkers(undefined, { anatomy: {} })).toBe(false);
  });

  it('keeps the parameter for a story in its own iframe, which the prop never reaches', () => {
    const iframe = (markers?: boolean) => ({ anatomy: { markers }, docs: { story: { inline: false } } });
    expect(blockMarkers(true, iframe())).toBe(false);
    expect(blockMarkers(false, iframe(true))).toBe(true);
  });
});

describe('the table with markers', () => {
  const parts: AnatomyPartDefinition[] = [
    { id: 'track', name: 'Track' },
    { id: 'fill', name: 'Fill' },
    { id: 'thumb', name: 'Thumb' },
  ];

  it('changes nothing when markers are off', () => {
    const entries = renderTable({ parts });
    expect(entries.map((li) => li.getAttribute('aria-label'))).toEqual(['Track', 'Fill', 'Thumb']);
    expect(entries.map((li) => li.textContent)).toEqual(['Tracktrack', 'Fillfill', 'Thumbthumb']);
    expect(document.querySelector('[data-anatomy-number]')).toBeNull();
    // The indicator dot is still there, and is the only aria-hidden element.
    expect(entries.every((li) => li.querySelectorAll('[aria-hidden="true"]').length === 1)).toBe(true);
  });

  it('shows each number before its name and starts the accessible name with it', () => {
    const entries = renderTable({ parts, markerOrder: markerOrder({ parts }, []) });
    expect(entries.map((li) => li.getAttribute('aria-label'))).toEqual(['1, Track', '2, Fill', '3, Thumb']);
    expect(entries.map((li) => li.dataset.anatomyNumber)).toEqual(['1', '2', '3']);
    expect(entries.map((li) => li.textContent)).toEqual(['1Tracktrack', '2Fillfill', '3Thumbthumb']);
  });

  it('keeps the canvas number of each part in a curated subset', () => {
    const entries = renderTable({
      parts: [{ id: 'thumb', name: 'Thumb' }, { id: 'extra', name: 'Not in the canvas' }],
      markerOrder: markerOrder({ parts }, []),
    });
    expect(entries.map((li) => li.getAttribute('aria-label'))).toEqual(['3, Thumb', 'Not in the canvas']);
    expect(entries[1].hasAttribute('data-anatomy-number')).toBe(false);
  });

  it('gives every number the width of the longest, so the names line up', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, name: `Part ${i}`, description: `About part ${i}.` }));
    const entries = renderTable({ parts: many, markerOrder: markerOrder({ parts: many }, []) });
    const widths = entries.map((li) => (li.querySelector('span') as HTMLElement).style.width);
    expect(new Set(widths).size).toBe(1);
    expect(parseFloat(widths[0])).toBeGreaterThan(20);
    const paddings = entries.map((li) => (li.children[1] as HTMLElement).style.paddingLeft);
    expect(new Set(paddings).size).toBe(1);
    expect(parseFloat(paddings[0])).toBe(parseFloat(widths[0]) + 8);
  });

  it('numbers from the discovered order when the story lists no parts', () => {
    expect(markerOrder({}, parts)).toEqual(['track', 'fill', 'thumb']);
    expect(markerOrder({ parts: [parts[2]] }, parts)).toEqual(['thumb']);
    expect(markerNumber(['track', 'fill'], 'fill')).toBe(2);
    expect(markerNumber(['track', 'fill'], 'thumb')).toBeUndefined();
  });
});

describe('the table and the canvas agree', () => {
  /**
   * The panel and the blocks show `parameters.anatomy.parts`, else the list
   * the decorator announces (`controller.getParts()`), and number it with
   * `markerOrder`. Every number must be the one core paints on that part.
   */
  function expectAgreement(html: string, parts?: AnatomyPartDefinition[]) {
    const root = mount(html);
    const { controller, numbers } = canvasNumbers(root, parts);
    const discovered = controller.getParts();
    const shown = parts ?? discovered;
    const entries = renderTable({ parts: shown, markerOrder: markerOrder({ parts }, discovered) });

    expect(entries).toHaveLength(shown.length);
    entries.forEach((li, i) => {
      const id = shown[i].id;
      expect([...(numbers.get(id) ?? [])]).toEqual([Number(li.dataset.anatomyNumber)]);
      expect(li.getAttribute('aria-label')).toBe(`${li.dataset.anatomyNumber}, ${shown[i].name}`);
    });
    controller.destroy();
    expect(document.querySelector('.ca-marker')).toBeNull();
  }

  it('with auto-discovered parts, an input nested in its container included', () => {
    expectAgreement(FIELD);
  });

  it('with `parts` in another order than the DOM', () => {
    expectAgreement(FIELD, [
      { id: 'input', name: 'Input' },
      { id: 'label', name: 'Label' },
      { id: 'container', name: 'Container' },
      { id: 'hint', name: 'Hint' },
      { id: 'leading-icon', name: 'Leading icon' },
    ]);
  });

  it('with a part shared by several elements', () => {
    expectAgreement(TABS);
  });
});
