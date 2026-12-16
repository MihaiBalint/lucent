export function readVisualViewport(viewport: { height: number; offsetTop: number } | null, innerHeight: number) {
  const height = Math.max(0, Math.round(viewport?.height ?? innerHeight));
  const offset = Math.max(0, Math.round(viewport?.offsetTop ?? 0));
  return { height, offset };
}
