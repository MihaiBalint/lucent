export type SceneGeometry = "box" | "sphere" | "cone" | "cylinder" | "torus" | "icosahedron" | "plane" | "torusKnot";

export interface SceneMesh {
  geometry: SceneGeometry;
  args: number[];
  position: [number, number, number];
  rotation: [number, number, number];
  color: string;
  roughness: number;
  metalness: number;
}

export interface SceneSpec {
  background: string;
  animate: "spin" | "none";
  camera: [number, number, number];
  meshes: SceneMesh[];
}

const GEOMETRIES = new Set<SceneGeometry>([
  "box",
  "sphere",
  "cone",
  "cylinder",
  "torus",
  "icosahedron",
  "plane",
  "torusKnot",
]);

const NAMED = /^(white|black|silver|gray|red|orange|gold|yellow|green|teal|cyan|blue|indigo|violet|purple|pink)$/i;

export function parseScene(source: string): SceneSpec | null {
  try {
    return normalizeScene(JSON.parse(source));
  } catch {
    return null;
  }
}

export function normalizeScene(input: unknown): SceneSpec | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const source = input as Record<string, unknown>;
  const meshesIn = Array.isArray(source.meshes) ? source.meshes.slice(0, 30) : null;
  if (!meshesIn?.length) return null;
  const meshes: SceneMesh[] = [];
  for (const item of meshesIn) {
    if (!item || typeof item !== "object") continue;
    const mesh = item as Record<string, unknown>;
    if (typeof mesh.geometry !== "string" || !GEOMETRIES.has(mesh.geometry as SceneGeometry)) continue;
    const color = sanitizeColor(mesh.color);
    if (!color) continue;
    meshes.push({
      geometry: mesh.geometry as SceneGeometry,
      args: numberList(mesh.args, 6, -20, 20),
      position: tuple3(mesh.position, 0),
      rotation: tuple3(mesh.rotation, 0),
      color,
      roughness: clamp(numberOr(mesh.roughness, 0.45), 0, 1),
      metalness: clamp(numberOr(mesh.metalness, 0.12), 0, 1),
    });
  }
  if (!meshes.length) return null;
  const camera = tuple3(isRecord(source.camera) ? source.camera.position : source.camera, 4);
  const fallbackCamera: [number, number, number] = camera.every((value) => value === 4) ? [4.2, 2.4, 5.2] : camera;
  return {
    background: sanitizeColor(source.background) ?? "#101218",
    animate: source.animate === "none" ? "none" : "spin",
    camera: source.camera ? fallbackCamera : [4.2, 2.4, 5.2],
    meshes,
  };
}

function sanitizeColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed)) return trimmed;
  if (NAMED.test(trimmed)) return trimmed.toLowerCase();
  return null;
}

function numberList(value: unknown, max: number, min: number, limit: number): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, max)
    .map((item) => clamp(Number(item), min, limit))
    .filter((item) => Number.isFinite(item));
}

function tuple3(value: unknown, fallback: number): [number, number, number] {
  const list = numberList(value, 3, -50, 50);
  return [list[0] ?? fallback, list[1] ?? fallback, list[2] ?? fallback];
}

function numberOr(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
