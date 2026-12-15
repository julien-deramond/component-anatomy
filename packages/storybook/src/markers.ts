/**
 * Numbered markers, shared by the preview decorator (which turns them on in
 * the canvas) and the tables (which show the same numbers). No Storybook
 * imports, so every entry can bundle it.
 */
import type { AnatomyPartDefinition } from '@component-anatomy/core';

import { MARKERS_ATTRIBUTE, PARAM_KEY } from './constants.js';
import type { AnatomyParameters } from './types.js';

/**
 * Whether the controller mounted over `canvas` numbers its parts.
 *
 * `parameters.anatomy.markers` decides for a story. On a docs page, an
 * `<Anatomy markers>` block overrides it for its own canvas. A block has no
 * way to hand the decorator a prop, but the story's canvas element renders
 * inside the block's wrapper, so the block writes its choice on that wrapper
 * and the decorator reads it here, once, when it mounts the controller.
 *
 * A story that docs render in its own iframe (`docs.story.inline: false`)
 * isn't inside the wrapper's document, so it keeps its parameter.
 */
export function markersFor(canvas: Element, params: AnatomyParameters): boolean {
  const fromBlock = canvas.closest(`[${MARKERS_ATTRIBUTE}]`)?.getAttribute(MARKERS_ATTRIBUTE);
  if (fromBlock === 'true') return true;
  if (fromBlock === 'false') return false;
  return params.markers === true;
}

/**
 * Whether a doc block's table numbers its parts: the same choice the canvas
 * made in `markersFor`. The block's `markers` prop only reaches a story that
 * renders inline, inside the block's wrapper. A story in its own iframe
 * (`docs.story.inline: false`) keeps its parameter, so its table does too:
 * numbers on the table and none on the canvas would disagree.
 */
export function blockMarkers(
  prop: boolean | undefined,
  storyParameters: Record<string, unknown> | undefined
): boolean {
  const docs = storyParameters?.docs as { story?: { inline?: boolean } } | undefined;
  const inline = docs?.story?.inline !== false;
  if (prop !== undefined && inline) return prop;
  const params = storyParameters?.[PARAM_KEY] as AnatomyParameters | undefined;
  return params?.markers === true;
}

/**
 * Part ids in the order the canvas numbers them, the way core does: the
 * story's `parts`, else the order discovery found them in, which is
 * `controller.getParts()` as the decorator announces it over the channel.
 */
export function markerOrder(
  params: AnatomyParameters | undefined,
  discovered: AnatomyPartDefinition[]
): string[] {
  return (params?.parts ?? discovered).map((part) => part.id);
}

/** The number a part's marker shows in the canvas, or `undefined` when it has none. */
export function markerNumber(order: readonly string[], partId: string): number | undefined {
  const index = order.indexOf(partId);
  return index === -1 ? undefined : index + 1;
}
