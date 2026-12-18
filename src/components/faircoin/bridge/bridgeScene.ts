import {
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { MotionValue } from 'framer-motion';
import { createBridgeCoin } from './bridgeCoin';

// The arch, deck and rolling contact share one profile, measured in coin radii.
const span = 4.6;
const road = (x: number) => new Vector3(x, 0.52 * Math.cos(x * 0.48), 1.4 * Math.cos(x * 0.34));
const tangent = (x: number) =>
  new Vector3(1, -0.2496 * Math.sin(x * 0.48), -0.476 * Math.sin(x * 0.34)).normalize();

// Sweep the cross section along the road. Keeping each arch's faces in
// narrow strips avoids stretching a triangulated flat wall around the bend.
function masonry(start: number, radius: number, rise: number, depth: number) {
  const positions: number[] = [];
  const shading: number[] = [];
  const indices: number[] = [];
  const half = depth / 2;
  const mid = start + span / 2;
  const sections = [
    [start, -7],
    [mid - radius, -7],
    ...Array.from({ length: 97 }, (_, i) => {
      const angle = Math.PI * (i / 96);
      return [mid - radius * Math.cos(angle), radius * (Math.sin(angle) - 1) - rise];
    }),
    [mid + radius, -7],
    [start + span, -7],
  ];
  for (const [j, [x, soffit]] of sections.entries()) {
    const { y, z } = road(x);
    // Round the two lips and darken the underside into the vault.
    const profile = [
      [soffit, half - 0.024, 0.89],
      [soffit + 0.007, half - 0.007, 0.96],
      [soffit + 0.024, half, 1],
      [soffit + 0.05, half, 1],
      [-0.05, half, 1],
      [-0.024, half, 1],
      [-0.007, half - 0.007, 1],
      [0, half - 0.024, 1],
      [0, half - 0.05, 1],
      [0, -half + 0.05, 1],
      [0, -half + 0.024, 1],
      [-0.007, -half + 0.007, 1],
      [-0.024, -half, 1],
      [-0.05, -half, 1],
      [soffit, -half, 0.78],
      [soffit, 0, 0.4],
      [soffit, half - 0.05, 0.83],
    ];
    for (const [k, [dy, dz, ao]] of profile.entries()) {
      positions.push(x, y + dy, z + dz);
      shading.push(ao, ao, ao);
      if (j === 0) continue;
      const a = (j - 1) * profile.length + k;
      const b = k + 1 === profile.length ? a - k : a + 1;
      const c = a + profile.length;
      indices.push(a, c, b, b, c, b + profile.length);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(shading, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function mountBridge(canvas: HTMLCanvasElement, progress: MotionValue<number>) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearAlpha(0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const colors = getComputedStyle(canvas);
  // Oxy's generated CSS uses modern space-separated rgb(). Three parses
  // the legacy comma syntax. Keep the scene tied to the actual brand tokens.
  function tone(token: string) {
    const value = colors.getPropertyValue(token).trim();
    const rgb = /^rgb\((\d+)\s+(\d+)\s+(\d+)\)$/.exec(value);
    return new Color(rgb ? `rgb(${rgb[1]},${rgb[2]},${rgb[3]})` : value);
  }
  const lime = tone('--bridge-lime');
  const ink = tone('--foreground');
  const stone = tone('--card');
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const sky = new HemisphereLight(tone('--primary-foreground'), tone('--muted'), 1.44);
  const sun = new DirectionalLight(tone('--primary-foreground'), 2.45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, bottom: -8, top: 8, far: 48 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.00014;
  sun.shadow.radius = 3;
  const edge = new DirectionalLight(lime, 0.58);
  edge.position.set(1, 4, -4);
  scene.add(sky, sun, sun.target, edge);
  const material = new MeshStandardMaterial({ color: stone, roughness: 0.72, vertexColors: true });
  const archMaterial = new MeshStandardMaterial({
    color: tone('--muted'),
    roughness: 0.84,
    vertexColors: true,
  });
  for (let i = -5; i < 5; i++) {
    const start = i * span;
    const arch = new Mesh(masonry(start, span / 2 - 0.22, 0.34, 1.95), material);
    const inner = new Mesh(masonry(start, span / 2 - 0.35, 0.53, 1.68), archMaterial);
    inner.position.y = -0.045;
    for (const mesh of [arch, inner]) {
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);
    }
  }
  const coin = createBridgeCoin(lime, ink);
  coin.traverse((child) => {
    if (child instanceof Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  scene.add(coin);

  // Follow two complete rotations, integrating the incline instead of sliding
  // the centre in world X. Scrolling backwards retraces exactly the same path.
  const length = 4 * Math.PI;
  const divisions = 240;
  const positions = [0];
  for (let i = 1; i <= divisions; i++) {
    const last = positions[i - 1];
    positions.push(last + (tangent(last).x * length) / (2 * divisions));
  }
  const up = new Vector3(0, 1, 0);
  let width = 0;
  let height = 0;
  let frame = 0;
  const draw = () => {
    frame = 0;
    if (!width || !height || gl.isContextLost()) return;
    const t = Math.max(0, Math.min(1, progress.get()));
    const travel = (t - 0.5) * 2;
    const index = Math.abs(travel) * divisions;
    const i = Math.min(divisions - 1, Math.floor(index));
    const x = Math.sign(travel) * (positions[i] + (positions[i + 1] - positions[i]) * (index - i));
    const contact = road(x);
    const forward = tangent(x);
    const normal = forward.clone().cross(up).normalize();
    const vertical = normal.clone().cross(forward);
    coin.position.copy(contact).add(vertical);
    coin.quaternion.setFromRotationMatrix(coin.matrix.makeBasis(forward, vertical, normal));
    coin.rotateZ(-length * t);
    const halfHeight = Math.max(2.14, (1.46 * height) / width);
    const halfWidth = (halfHeight * width) / height;
    const pan = -travel * Math.min(halfWidth * 0.36, 2.6, halfWidth - 1.35);
    camera.left = pan - halfWidth;
    camera.right = pan + halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    const focus = contact.clone();
    focus.y += 0.18;
    camera.position.copy(focus).add(new Vector3(6 * travel, 6 + 1.6 * Math.sin(t * Math.PI), 18));
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    sun.target.position.copy(contact);
    sun.position.copy(contact).add(new Vector3(-8, 10, 4.2));
    renderer.render(scene, camera);
    canvas.dataset.ready = '';
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  const resize = new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, 2500 / width));
    renderer.setSize(width, height, false);
    schedule();
  });
  resize.observe(canvas);
  const unsubscribe = progress.on('change', schedule);
  const lost = () => {
    delete canvas.dataset.ready;
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', schedule);
  return () => {
    unsubscribe();
    resize.disconnect();
    cancelAnimationFrame(frame);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', schedule);
    sun.shadow.dispose();
    scene.traverse((child) => {
      if (child instanceof Mesh) {
        (child.geometry as BufferGeometry).dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of materials) m.dispose();
      }
    });
    renderer.dispose();
    lost();
  };
}
