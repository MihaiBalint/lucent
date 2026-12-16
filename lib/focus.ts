export function wrapTab(items: HTMLElement[], shift: boolean, active: Element | null): HTMLElement | null {
  if (!items.length) return null;
  const first = items[0];
  const last = items[items.length - 1];
  if (shift && active === first) return last;
  if (!shift && active === last) return first;
  return null;
}

export const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
