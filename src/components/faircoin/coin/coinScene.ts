import { DirectionalLight, HemisphereLight, MathUtils } from 'three';
import type { MotionValue } from 'framer-motion';
import { createFairCoin, createSignature } from './createFairCoin';
import { finish, type CoinPose } from './coinDesign';
import { mountCirculation } from './circulationScene';
import { mountSculpture } from './mountSculpture';

export function mountCoin(
  canvas: HTMLCanvasElement,
  progress: MotionValue<number>,
  pose: CoinPose,
) {
  if (pose === 'circulation') return mountCirculation(canvas, progress);
  return mountSculpture(canvas, progress, (scene, camera) => {
    const coin = createFairCoin();
    const studio = new HemisphereLight('white', finish.rim, 1.46);
    const key = new DirectionalLight('white', 2.3);
    const rim = new DirectionalLight(finish.rim, 2);
    key.position.set(-5, 7, 4);
    rim.position.set(3, 4, -5);
    scene.add(coin, studio, key, rim);
    camera.position.z = 6;
    if (pose === 'signature') {
      const mark = createSignature();
      scene.add(mark);
      const [disc, letter] = mark.children;
      return (t, width, height) => {
        camera.left = (-1.12 * width) / height;
        camera.right = -camera.left;
        camera.top = 1.12;
        camera.bottom = -1.12;
        // Exchange the two profiles only when seen edge-on. The green half
        // keeps the axis of the coin until the pearl F settles alongside it.
        const turn = MathUtils.smootherstep(t, 0.115, 0.455);
        const lock = MathUtils.smootherstep(t, 0.285, 0.515);
        const angle = Math.PI * turn;
        coin.visible = turn < 0.5;
        coin.rotation.set(0.13 * (1 - 2 * turn), angle, 0);
        mark.visible = !coin.visible;
        mark.scale.setScalar(2.18);
        disc.rotation.y = angle - Math.PI;
        disc.position.x = -0.22 * lock;
        letter.rotation.y = 1.32 * (1 - lock);
        letter.position.x = 0.32 + 0.23 * (1 - lock);
        letter.position.z = -0.22 * (1 - lock);
        letter.scale.setScalar(lock);
        mark.rotation.x = -0.08 * lock;
        mark.position.x = -0.07 * lock;
      };
    }
    return (t, width, height) => {
      const radius = 1.07;
      camera.left = -radius * Math.max(1, width / height);
      camera.right = -camera.left;
      camera.top = radius * Math.max(1, height / width);
      camera.bottom = -camera.top;
      const phase = (t - 0.5) * 2 * Math.PI;
      coin.rotation.set(-0.22 + 0.13 * Math.sin(phase), phase - 0.55 * Math.sin(phase), -0.12);
    };
  });
}
