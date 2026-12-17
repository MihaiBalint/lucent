import * as THREE from "three";
import { parseScene, type SceneMesh, type SceneSpec } from "../lib/scene";

const root = document.getElementById("root");
let active: { stop: () => void } | null = null;

function geometry(mesh: SceneMesh): THREE.BufferGeometry {
  const args = mesh.args;
  switch (mesh.geometry) {
    case "box":
      return new THREE.BoxGeometry(args[0] || 1, args[1] || 1, args[2] || 1);
    case "sphere":
      return new THREE.SphereGeometry(Math.max(args[0] || 0.5, 0.05), 32, 24);
    case "cone":
      return new THREE.ConeGeometry(Math.max(args[0] || 0.4, 0.05), Math.max(args[1] || 1, 0.05), 28);
    case "cylinder":
      return new THREE.CylinderGeometry(
        Math.max(args[0] || 0.4, 0.05),
        Math.max(args[1] || args[0] || 0.4, 0.05),
        Math.max(args[2] || 1, 0.05),
        28,
      );
    case "torus":
      return new THREE.TorusGeometry(Math.max(args[0] || 0.6, 0.05), Math.max(args[1] || 0.16, 0.02), 16, 48);
    case "icosahedron":
      return new THREE.IcosahedronGeometry(Math.max(args[0] || 0.7, 0.05), 0);
    case "plane":
      return new THREE.PlaneGeometry(Math.max(args[0] || 6, 0.2), Math.max(args[1] || 6, 0.2));
    case "torusKnot":
      return new THREE.TorusKnotGeometry(Math.max(args[0] || 0.45, 0.05), Math.max(args[1] || 0.14, 0.02), 90, 12);
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

function showMessage(text: string) {
  if (!root) return;
  root.replaceChildren();
  const paragraph = document.createElement("p");
  paragraph.id = "msg";
  paragraph.textContent = text;
  root.appendChild(paragraph);
}

function render(spec: SceneSpec) {
  active?.stop();
  if (!root) return;
  root.replaceChildren();
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const width = root.clientWidth || 640;
  const height = root.clientHeight || 380;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.setClearColor(spec.background);
  root.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  const group = new THREE.Group();
  scene.add(group);
  scene.add(new THREE.AmbientLight("#ffffff", 0.62));
  const key = new THREE.DirectionalLight("#fff7ed", 1.35);
  key.position.set(4, 7, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#c7d2fe", 0.45);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  const grid = new THREE.GridHelper(10, 10, "#334155", "#1e293b");
  scene.add(grid);

  for (const mesh of spec.meshes) {
    const material = new THREE.MeshStandardMaterial({
      color: mesh.color,
      roughness: mesh.roughness,
      metalness: mesh.metalness,
    });
    const object = new THREE.Mesh(geometry(mesh), material);
    object.position.set(mesh.position[0], mesh.position[1], mesh.position[2]);
    object.rotation.set(mesh.rotation[0], mesh.rotation[1], mesh.rotation[2]);
    if (mesh.geometry === "plane") object.rotation.x = -Math.PI / 2;
    group.add(object);
  }

  let yaw = 0.55;
  let pitch = 0.42;
  let distance = Math.max(3.4, Math.hypot(spec.camera[0], spec.camera[1], spec.camera[2]));
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let spinning = spec.animate === "spin" && !reduceMotion;
  let engaged = false;

  const place = () => {
    camera.position.set(
      distance * Math.sin(yaw) * Math.cos(pitch),
      distance * Math.sin(pitch) + 0.35,
      distance * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(0, 0.55, 0);
  };
  place();

  const onDown = (event: PointerEvent) => {
    dragging = true;
    engaged = true;
    spinning = false;
    lastX = event.clientX;
    lastY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent) => {
    if (!dragging) return;
    yaw += (event.clientX - lastX) * 0.008;
    pitch = Math.max(-1.1, Math.min(1.15, pitch + (event.clientY - lastY) * 0.006));
    lastX = event.clientX;
    lastY = event.clientY;
    place();
  };
  const onUp = () => {
    dragging = false;
  };
  const onWheel = (event: WheelEvent) => {
    if (!engaged && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    distance = Math.max(2.2, Math.min(18, distance + event.deltaY * 0.008));
    place();
  };
  renderer.domElement.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

  let frame = 0;
  const tick = () => {
    if (spinning) {
      yaw += 0.0045;
      place();
    }
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  tick();

  const onResize = () => {
    const nextWidth = root.clientWidth || 640;
    const nextHeight = root.clientHeight || 380;
    camera.aspect = nextWidth / nextHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(nextWidth, nextHeight);
  };
  window.addEventListener("resize", onResize);
  active = {
    stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      renderer.dispose();
    },
  };
}

let delivered = false;
let lastSource = "";
const announce = window.setInterval(() => {
  if (!delivered) window.parent.postMessage({ type: "lucent-ready", kind: "scene" }, "*");
}, 200);

window.addEventListener("message", (event: MessageEvent) => {
  const data = event.data as { type?: string; source?: string } | null;
  if (data?.type === "lucent-resize") {
    window.dispatchEvent(new Event("resize"));
    return;
  }
  if (!data || data.type !== "lucent-scene" || typeof data.source !== "string" || data.source === lastSource) return;
  delivered = true;
  lastSource = data.source;
  window.clearInterval(announce);
  const spec = parseScene(data.source);
  if (!spec) {
    showMessage("This scene is incomplete or uses an unsupported shape.");
    return;
  }
  render(spec);
});

window.parent.postMessage({ type: "lucent-ready", kind: "scene" }, "*");
