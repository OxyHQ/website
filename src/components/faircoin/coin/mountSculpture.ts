import {
  type BufferGeometry,
  DirectionalLight,
  Mesh,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { cancelFrame, frame, type MotionValue } from 'framer-motion';

type Frame = (t: number, width: number, height: number) => void;
type Setup = (scene: Scene, camera: OrthographicCamera, renderer: WebGLRenderer) => Frame;

/** A single on-demand renderer for the bridge and the smaller product views. */
export function mountSculpture(
  canvas: HTMLCanvasElement,
  progress: MotionValue<number>,
  setup: Setup,
) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearAlpha(0);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const pose = setup(scene, camera, renderer);
  let width = 0;
  let height = 0;
  const draw = () => {
    if (!width || !height || gl.isContextLost()) return;
    pose(Math.max(0, Math.min(1, progress.get())), width, height);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    canvas.dataset.ready = '';
  };
  // Motion updates progress before its render phase. Queue the draw there,
  // so large scroll jumps paint the camera and the text in the same frame.
  const schedule = () => {
    frame.render(draw);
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
    cancelFrame(draw);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', schedule);
    const resources = new Set<{ dispose(): void }>();
    scene.traverse((child) => {
      if (child instanceof DirectionalLight) resources.add(child.shadow);
      if (child instanceof Mesh) {
        resources.add(child.geometry as BufferGeometry);
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of materials) resources.add(m);
      }
    });
    for (const resource of resources) resource.dispose();
    renderer.dispose();
    lost();
  };
}
