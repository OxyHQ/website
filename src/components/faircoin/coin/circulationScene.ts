import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { MotionValue } from 'framer-motion';
import { coins } from './circulation';
import { timelineAt } from './orbit';
import { createOrbitRibbon } from './orbitRibbon';
import { measureExchangeLayout, type ExchangeLayout } from './exchange';
import { createFairCoin } from './createFairCoin';
import { mountSculpture } from './mountSculpture';

function contactShadow() {
  const shader = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 point;
      void main(){
        point = position.xy * 2.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 point;
      void main(){
        float distanceToCentre = dot(point,point);
        gl_FragColor = vec4(0.,0.,0., .82 * (1. - smoothstep(.02, .94, distanceToCentre)));
      }
    `,
  });
  return new Mesh(new PlaneGeometry(), shader);
}

export function mountCirculation(canvas: HTMLCanvasElement, progress: MotionValue<number>) {
  return mountSculpture(canvas, progress, (scene, camera) => {
    const die = createFairCoin();
    // Lower the reflected fill under each bevel, retaining the enamel
    // highlights on the upper faces in this darker scene.
    die.material.uniforms.leaf.value.multiplyScalar(0.55);
    die.material.uniforms.lime.value.multiplyScalar(1.3);
    die.material.uniforms.edgeFill.value = 0.24;
    const pieces = coins.map((index) => {
      // One perforated mesh and shader program. Only the light varies by height.
      const piece = index === 0 ? die : new Mesh(die.geometry, die.material.clone());
      scene.add(piece);
      return piece;
    });
    const left = contactShadow();
    const right = left.clone();
    const ribbon = createOrbitRibbon();
    scene.add(left, right, ribbon);
    let measuredWidth = 0;
    let layout: ExchangeLayout = 'compact';
    return (t, width, height) => {
      if (width !== measuredWidth) {
        layout = measureExchangeLayout(canvas, width);
        measuredWidth = width;
      }
      const frame = timelineAt(t, width, height, layout);
      const { unit, stage, floor, originX, orbit } = frame;
      ribbon.visible = orbit.size > 0;
      ribbon.scale.setScalar(orbit.size);
      ribbon.position.set(orbit.x, orbit.y, orbit.z);
      ribbon.rotation.z = orbit.roll;
      camera.right = width / 2;
      camera.left = -camera.right;
      camera.top = height / 2;
      camera.bottom = -camera.top;
      camera.position.z = 12 * height;
      camera.far = 24 * height;
      for (const [i, piece] of pieces.entries()) {
        const pose = frame.pieces[i];
        if (ribbon.visible && i < 4) {
          ribbon.material.uniforms.discs.value[i].set(pose.x, pose.y, pose.z, pose.size);
        }
        piece.position.set(pose.x, pose.y, pose.z);
        piece.rotation.set(pose.pitch, pose.yaw, pose.roll);
        piece.scale.setScalar(pose.size);
        piece.material.uniforms.exposure.value = pose.light;
      }
      left.position.set(originX - 1.16 * stage.open * unit, floor, -5 * unit);
      right.position.set(originX + 1.16 * unit, floor, -5 * unit);
      const radius = stage.size * unit * 3.1;
      left.scale
        .set(radius, radius * Math.sin(stage.tilt), 1)
        .multiplyScalar(Math.min(1, Math.max(0, (stage.t - 0.195) / 0.08)));
      right.scale
        .copy(left.scale)
        .multiplyScalar(Math.min(1, Math.max(0, (stage.t - 0.68) / 0.09)));
    };
  });
}
