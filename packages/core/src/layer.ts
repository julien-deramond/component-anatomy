/**
 * Where core puts its fixed overlays and badges. A `z-index` can't lift an
 * element of `<body>` above the top layer, so for a target inside a
 * `<dialog>` or a popover they go into that element: they open, close and
 * stack with it.
 */
export function layerFor(element: Element): HTMLElement {
  for (let el: Element | null = element; el; el = parentOf(el)) {
    if (el instanceof HTMLDialogElement || (el instanceof HTMLElement && el.hasAttribute('popover'))) return el;
  }
  return document.body;
}

/**
 * A fixed, empty element at `top: 0; left: 0` in `host`. Its viewport
 * position is where `host` puts its fixed children: 0, 0 in `<body>`, the
 * dialog's own corner when the dialog has a transform (an opening animation,
 * say). Placements are shifted by it.
 */
export function createProbe(host: HTMLElement): HTMLElement {
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none';
  host.appendChild(probe);
  return probe;
}

export function originOf(probe: HTMLElement | null): { left: number; top: number } {
  if (!probe) return { left: 0, top: 0 };
  const rect = probe.getBoundingClientRect();
  return { left: rect.left, top: rect.top };
}

/** The parent in the flat tree: the slot, the parent, or the shadow host. */
export function parentOf(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const rootNode = el.getRootNode();
  return rootNode instanceof ShadowRoot ? rootNode.host : null;
}
