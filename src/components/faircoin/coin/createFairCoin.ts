import {
  Color,
  Float32BufferAttribute,
  Path,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector2,
} from 'three';

import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { coinEnamel } from './coinEnamel';
import { fairCoinDies, slotShape, type Outline } from './coinDesign';

function inlay(outline: Outline) {
  const shape = new Shape();
  const x = (n: number) => (n - 310) * 0.00245;
  const y = (n: number) => (320 - n) * 0.00245;
  for (const [i, pt] of outline.entries()) {
    if (i === 0) shape.moveTo(x(pt[0]), y(pt[1]));
    else if (pt.length === 2) shape.lineTo(x(pt[0]), y(pt[1]));
    else if (pt.length === 4) shape.quadraticCurveTo(x(pt[0]), y(pt[1]), x(pt[2]), y(pt[3]));
    else shape.bezierCurveTo(x(pt[0]), y(pt[1]), x(pt[2]), y(pt[3]), x(pt[4]), y(pt[5]));
  }
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.034,
    bevelThickness: 0.017,
    bevelSize: 0.012,
    bevelSegments: 6,
    curveSegments: 14,
  });
  return geometry.translate(0, 0, 0.094);
}

// Each aperture is cut through the solid. The extrusion grows into the holes
// by the bevel width, so the finished openings retain the mark's proportions.
function slot(side: number) {
  const path = new Path();
  const a = slotShape.width / 2 + bevel;
  const b = slotShape.height / 2 + bevel;
  const r = slotShape.corner + bevel;
  const angle = (slotShape.angle * Math.PI) / 180;
  const point = (x: number, y: number) =>
    new Vector2(
      x * Math.cos(angle) - y * Math.sin(angle) - slotShape.dx * side,
      x * Math.sin(angle) + y * Math.cos(angle) + slotShape.dy * side,
    );
  // Build tangent quarter circles in the same local frame as the coin face.
  for (let corner = 0; corner < 4; corner++) {
    const cx = (corner === 0 || corner === 3 ? 1 : -1) * (a - r);
    const cy = (corner < 2 ? 1 : -1) * (b - r);
    for (let i = 0; i <= 7; i++) {
      const phi = ((corner + i / 7) * Math.PI) / 2;
      const v = point(cx + r * Math.cos(phi), cy + r * Math.sin(phi));
      if (!corner && !i) path.moveTo(v.x, v.y);
      else path.lineTo(v.x, v.y);
    }
  }
  path.closePath();
  return path;
}

const bevel = 0.058;

export function createFairCoin() {
  const outline = new Shape();
  outline.absarc(0, 0, 1 - bevel, 0, 2 * Math.PI, true);
  outline.holes.push(slot(1), slot(-1));
  const die = new ExtrudeGeometry(outline, {
    curveSegments: 72,
    depth: 0.09,
    bevelSegments: 10,
    bevelSize: bevel,
    bevelThickness: 0.081,
  });
  die.translate(0, 0, -0.045);
  die.deleteAttribute('normal');
  die.deleteAttribute('uv');
  const surface = mergeVertices(die);
  die.dispose();
  surface.computeVertexNormals();
  return new Mesh(surface, coinEnamel());
}

export function createSignature() {
  const face = new Group();
  for (const { outline, base, light } of fairCoinDies) {
    const geometry = inlay(outline);
    const from = new Color(base);
    const highlight = new Color(light);
    const colors: number[] = [];
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      const z = position.getZ(i);
      const weight = Math.max(0, Math.min(1, (y + 0.4) * 0.72 + (z - 0.143) * -14));
      colors.push(...from.clone().lerp(highlight, weight).toArray());
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    const material = new MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.04,
      roughness: 0.28,
      emissive: from,
      emissiveIntensity: 0.38,
    });
    // Independent pivots for the flip, in the same units as the minted disc.
    geometry.translate(face.children.length === 0 ? 0.22 : -0.32, 0, -0.111);
    geometry.scale(1, 1, 1.65);
    face.add(new Mesh(geometry, material));
  }
  return face;
}
