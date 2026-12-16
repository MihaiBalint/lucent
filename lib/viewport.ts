export function readVisualViewport(
  viewport: { height: number; width?: number; offsetTop: number; offsetLeft?: number } | null,
  innerWidth: number,
  innerHeight: number,
) {
  return {
    height: Math.max(0, Math.round(viewport?.height ?? innerHeight)),
    width: Math.max(0, Math.round(viewport?.width ?? innerWidth)),
    offsetTop: Math.max(0, Math.round(viewport?.offsetTop ?? 0)),
    offsetLeft: Math.max(0, Math.round(viewport?.offsetLeft ?? 0)),
  };
}

export function shouldPinDocument(scrollX: number, offsetLeft: number) {
  return scrollX !== 0 || offsetLeft !== 0;
}
