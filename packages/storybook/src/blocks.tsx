/**
 * Docs blocks entry — the `<Anatomy>` and `<AnatomyTable>` blocks for MDX
 * pages.
 *
 * Unlike the addon panel, this runs in the **preview iframe**, where
 * `storybook/manager-api` does not exist. It reaches the story's controller
 * over the addon channel instead: `Channel.emit` dispatches to local
 * listeners as well as across transports, so a block and the decorator that
 * mounted the story talk to each other directly, in-frame, with no extra
 * plumbing.
 *
 * `<Anatomy>` is the batteries-included block — canvas and table together,
 * laid out for that pairing specifically ([#13](https://github.com/julien-deramond/component-anatomy/issues/13#issuecomment-5475936860)):
 *
 * ```mdx
 * import { Meta } from '@storybook/addon-docs/blocks';
 * import { Anatomy } from '@component-anatomy/storybook/blocks';
 * import * as ButtonStories from './Button.stories';
 *
 * <Meta of={ButtonStories} />
 *
 * <Anatomy of={ButtonStories.Anatomy} />
 * ```
 *
 * `<AnatomyTable>` is the table alone, for a hand-placed `<Canvas>` or a
 * custom layout:
 *
 * ```mdx
 * import { Canvas, Meta } from '@storybook/addon-docs/blocks';
 * import { AnatomyTable } from '@component-anatomy/storybook/blocks';
 * import * as ButtonStories from './Button.stories';
 *
 * <Meta of={ButtonStories} />
 *
 * <Canvas of={ButtonStories.Anatomy} />
 * <AnatomyTable of={ButtonStories.Anatomy} />
 * ```
 */
import React, { useEffect, useState } from 'react';
import { addons } from 'storybook/preview-api';
import { AnchorMdx, Canvas, Unstyled, useOf } from '@storybook/addon-docs/blocks';
import type { Of } from '@storybook/addon-docs/blocks';
import type { AnatomyPartDefinition } from '@component-anatomy/core';

import { EVENTS, MARKERS_ATTRIBUTE, PARAM_KEY } from './constants.js';
import { matchesStory } from './channel.js';
import type { PartEnterEvent, PartsEvent, StoryScopedEvent } from './channel.js';
import { AnatomyCode, AnatomyMessage, AnatomyTable as AnatomyTablePrimitive } from './AnatomyTable.js';
import { blockMarkers, markerOrder } from './markers.js';
import type { AnatomyParameters } from './types.js';
import { isExternalHref } from './Description.js';
import type { DescriptionLink } from './Description.js';

// AnchorMdx routes a relative link (`?path=…`) through Storybook's channel. A link with a
// scheme or a protocol-relative one stays a plain link that leaves the preview iframe.
const DocsLink: DescriptionLink = (props) =>
  isExternalHref(props.href) ? <a {...props} target="_top" /> : <AnchorMdx {...props} target="_self" />;

export type AnatomyTableProps = {
  /**
   * The CSF export to document — a story export, or the whole module export
   * of a CSF file to read the meta's parameters.
   *
   * Omit it on an attached docs page (one with `<Meta of={...} />`, or an
   * autodocs page) to fall back to the page's current story, mirroring how
   * the other docs blocks resolve `of`.
   */
  of?: Of;
  /**
   * Part list override. Skips both `parameters.anatomy.parts` and
   * auto-discovery — useful for a hand-curated subset in prose.
   */
  parts?: AnatomyPartDefinition[];
  /**
   * Two-way hover sync with the rendered story. Default: `true`. Set to
   * `false` for a purely static table (also skips auto-discovery, since that
   * arrives over the channel).
   */
  sync?: boolean;
};

/**
 * `addons.getChannel()` throws when no channel is installed. That should not
 * happen inside a rendered docs page, but an MDX page is user-authored
 * content and a throw here would blank the whole page — degrade to a static
 * table instead.
 */
function getChannelSafely() {
  try {
    return addons.getChannel();
  } catch {
    return null;
  }
}

/**
 * `<AnatomyTable>` plus the `markers` choice of an `<Anatomy>` block around
 * it. Kept off `AnatomyTableProps`: a table next to a hand-placed `<Canvas>`
 * can't turn markers on in that canvas, so it follows the story's
 * `parameters.anatomy.markers`, which is what that canvas shows.
 */
type AnatomyTableBlockProps = AnatomyTableProps & { markers?: boolean };

const AnatomyTableBlock: React.FC<AnatomyTableBlockProps> = ({
  of,
  parts: partsProp,
  sync = true,
  markers,
}) => {
  const resolved = useOf(of ?? 'story', ['story', 'meta']);

  const storyParameters =
    resolved.type === 'meta' ? resolved.preparedMeta.parameters : resolved.story.parameters;
  const params = storyParameters?.[PARAM_KEY] as AnatomyParameters | undefined;

  // Only a story has a canvas to sync with. `of={SomeStories}` (a meta)
  // documents the component as a whole and can render static parts only.
  const storyId = resolved.type === 'story' ? resolved.story.id : undefined;

  const [discovered, setDiscovered] = useState<AnatomyPartDefinition[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const staticParts = partsProp ?? params?.parts;
  // Hover sync is wired even when the parts are static — an explicit list
  // still wants the canvas to light up. Only discovery depends on the channel.
  const wired = sync && !!storyId;

  useEffect(() => {
    setDiscovered([]);
    setActiveId(null);
    if (!wired) return;

    const channel = getChannelSafely();
    if (!channel) return;

    const onParts = (event: PartsEvent) => {
      if (!matchesStory(event?.storyId, storyId)) return;
      setDiscovered(event.parts);
    };
    const onEnter = (event: PartEnterEvent) => {
      if (!matchesStory(event?.storyId, storyId)) return;
      setActiveId(event.partId);
    };
    const onLeave = (event: StoryScopedEvent = {}) => {
      if (!matchesStory(event?.storyId, storyId)) return;
      setActiveId(null);
    };

    channel.on(EVENTS.PARTS, onParts);
    channel.on(EVENTS.PART_ENTER, onEnter);
    channel.on(EVENTS.PART_LEAVE, onLeave);

    // The block usually mounts before the story below it finishes rendering;
    // the request covers the other order.
    channel.emit(EVENTS.PARTS_REQUEST, { storyId } satisfies StoryScopedEvent);

    return () => {
      channel.off(EVENTS.PARTS, onParts);
      channel.off(EVENTS.PART_ENTER, onEnter);
      channel.off(EVENTS.PART_LEAVE, onLeave);
    };
  }, [wired, storyId]);

  const parts = staticParts ?? discovered;
  // Numbers come from the canvas's order, not from the rows: a curated
  // `parts` list keeps each part's canvas number. Without `parameters.anatomy
  // .parts` and with `sync={false}`, that order never arrives, so no numbers.
  const numbered = blockMarkers(markers, storyParameters);

  const emitHover = (partId: string) => {
    if (!wired) return;
    getChannelSafely()?.emit(EVENTS.HOVER_ITEM, { storyId, partId });
  };
  const emitLeave = () => {
    if (!wired) return;
    getChannelSafely()?.emit(EVENTS.LEAVE_ITEM, { storyId } satisfies StoryScopedEvent);
  };

  // `Unstyled` keeps the docs page's prose CSS (`.sbdocs` restyles ul/li/p/
  // code) from reaching the table.
  if (!params && !partsProp) {
    return (
      <Unstyled>
        <AnatomyMessage>
          No anatomy configured. Add <AnatomyCode>parameters.anatomy</AnatomyCode> to the story you
          pass to <AnatomyCode>of</AnatomyCode>, or pass a{' '}
          <AnatomyCode>parts</AnatomyCode> list to this block.
        </AnatomyMessage>
      </Unstyled>
    );
  }

  if (params?.disable && !partsProp) {
    return (
      <Unstyled>
        <AnatomyMessage>
          Anatomy is disabled for this story (<AnatomyCode>anatomy.disable</AnatomyCode>).
        </AnatomyMessage>
      </Unstyled>
    );
  }

  if (parts.length === 0) {
    return (
      <Unstyled>
        <AnatomyMessage>
          {resolved.type === 'meta' ? (
            <>
              No parts found. A meta has no canvas to discover parts from — pass a story to{' '}
              <AnatomyCode>of</AnatomyCode>, or list <AnatomyCode>parts</AnatomyCode> explicitly.
            </>
          ) : (
            <>
              No parts found. Auto-discovery reads the rendered story, so make sure it is on this
              page (e.g. with a <AnatomyCode>{'<Canvas of={…} />'}</AnatomyCode> block above), or
              list <AnatomyCode>parts</AnatomyCode> explicitly.
            </>
          )}
        </AnatomyMessage>
      </Unstyled>
    );
  }

  return (
    <Unstyled>
      <AnatomyTablePrimitive
        parts={parts}
        activeId={activeId}
        preset={params?.preset}
        theme={params?.theme}
        markerOrder={numbered ? markerOrder(params, discovered) : undefined}
        onItemEnter={emitHover}
        onItemLeave={emitLeave}
        linkComponent={DocsLink}
      />
    </Unstyled>
  );
};

export const AnatomyTable: React.FC<AnatomyTableProps> = AnatomyTableBlock;

/**
 * Injects the rule that tightens `<Anatomy>`'s canvas-to-table gap, once per
 * page — a module-level flag rather than `useState`, so mounting a second
 * `<Anatomy>` block doesn't append the rule again. Scoped under
 * `.ca-anatomy` so it never touches a bare `<Canvas>` placed by the consumer.
 *
 * Self-injected rather than asked of the consumer's `preview-head.html`: the
 * block owns both elements it is bridging, so the gap between them is its
 * concern, not config the consumer should have to wire up.
 */
let canvasGapStyleInjected = false;
function useCanvasGapStyle() {
  useEffect(() => {
    if (canvasGapStyleInjected || typeof document === 'undefined') return;
    canvasGapStyleInjected = true;
    const style = document.createElement('style');
    style.dataset.componentAnatomy = 'anatomy-block';
    style.textContent = '.ca-anatomy .sbdocs-preview { margin-bottom: 8px; }';
    document.head.appendChild(style);
  }, []);
}

export type AnatomyProps = AnatomyTableProps & {
  /**
   * Passed straight to the underlying `<Canvas>`. `'none'` (the default)
   * drops the show-code button along with the panel it opens — chrome that
   * mostly restates what the anatomy table already documents. Set explicitly
   * to keep it, e.g. for a consumer relying on that source elsewhere.
   */
  sourceState?: 'hidden' | 'shown' | 'none';
  /**
   * Number every part, in the canvas and in the table, for this block only.
   * Overrides the story's `parameters.anatomy.markers` either way: `markers`
   * turns them on, `markers={false}` off. Default: the parameter.
   */
  markers?: boolean;
};

/**
 * The canvas and its anatomy table, paired and tightened for that specific
 * combination ([#13](https://github.com/julien-deramond/component-anatomy/issues/13#issuecomment-5475936860)).
 * For a hand-placed `<Canvas>` — a custom layout, or a source panel this
 * block would otherwise hide — use `<AnatomyTable>` next to your own
 * `<Canvas>` instead.
 */
export const Anatomy: React.FC<AnatomyProps> = ({
  of,
  parts,
  sync,
  sourceState = 'none',
  markers,
}) => {
  useCanvasGapStyle();
  // The decorator reads this attribute from the story's canvas element, which
  // renders inside this wrapper (see `markersFor`). Read once, when the story
  // mounts its controller.
  const markersAttribute = markers === undefined ? {} : { [MARKERS_ATTRIBUTE]: String(markers) };
  return (
    <div className="ca-anatomy" {...markersAttribute}>
      <Canvas of={of} sourceState={sourceState} />
      <AnatomyTableBlock of={of} parts={parts} sync={sync} markers={markers} />
    </div>
  );
};
