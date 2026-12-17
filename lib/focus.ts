export type ComposerFocusReason = "pointer" | "switch";

const INTERACTIVE = "a[href], button, input, textarea, select, iframe, canvas, [contenteditable='true'], [role='menu'], [role='menuitem'], [role='slider'], [role='switch']";

export function isInteractiveTarget(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest(INTERACTIVE));
}

export function pointerSelection(text: string, anchorInside: boolean) {
  return anchorInside ? text : "";
}

export function selectionTextWithin(root: Element | null) {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return "";
  const node = selection.anchorNode;
  const inside = Boolean(node && root?.contains(node));
  return pointerSelection(selection.toString(), inside);
}

export function shouldFocusWindowComposer(input: {
  viewportWidth: number;
  pointerType: string;
  dialogOpen: boolean;
  menuOpen: boolean;
  interactive: boolean;
  selection: string;
  reason: ComposerFocusReason;
}) {
  if (input.viewportWidth < 768) return false;
  if (input.pointerType === "touch") return false;
  if (input.dialogOpen || input.menuOpen) return false;
  if (input.reason === "pointer" && (input.interactive || input.selection.trim().length > 0)) return false;
  return true;
}

export function composerDomId(threadId: string, paneThreadId: string | null) {
  return paneThreadId === threadId ? "composer-input" : `composer-${threadId}`;
}

export function focusComposerCaret(field: { value: string; focus: () => void; setSelectionRange: (start: number, end: number) => void }) {
  const end = field.value.length;
  field.focus();
  field.setSelectionRange(end, end);
  return { start: end, end };
}

export function wrapTab(items: HTMLElement[], shift: boolean, active: Element | null): HTMLElement | null {
  if (!items.length) return null;
  const first = items[0];
  const last = items[items.length - 1];
  if (shift && active === first) return last;
  if (!shift && active === last) return first;
  return null;
}

export const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
