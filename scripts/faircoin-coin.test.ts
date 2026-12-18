import { expect, test } from 'bun:test';
import { Euler, Raycaster, Vector3 } from 'three';
import { coinAt, coins, lastPayment, stageAt } from '../src/components/faircoin/coin/circulation';
import { timelineAt } from '../src/components/faircoin/coin/orbit';
import { createOrbitRibbon } from '../src/components/faircoin/coin/orbitRibbon';
import { exchangeAt, exchangeColumn } from '../src/components/faircoin/coin/exchange';
import { slotShape } from '../src/components/faircoin/coin/coinDesign';
import { createFairCoin } from '../src/components/faircoin/coin/createFairCoin';

test('both FairCoin slots pierce the disc and stop before the rim', () => {
  const coin = createFairCoin();
  const { angle, dx, dy, width } = slotShape;
  const radians = (angle * Math.PI) / 180;
  const axis = new Vector3(Math.cos(radians), Math.sin(radians), 0);

  for (const face of [-1, 1]) {
    const ray = new Raycaster(new Vector3(0, 0, face), new Vector3(0, 0, -face));
    expect(ray.intersectObject(coin).length).toBeGreaterThan(0);
    for (const side of [-1, 1]) {
      const centre = new Vector3(-side * dx, side * dy, face);
      const solid = (distance: number) => {
        ray.ray.origin.copy(centre).addScaledVector(axis, distance);
        return ray.intersectObject(coin).length > 0;
      };
      for (let i = -20; i <= 20; i++) {
        expect(solid((i * width) / 41), `face ${face}, slot ${side}, sample ${i}`).toBe(false);
      }
      expect(solid(-width * 0.6)).toBe(true);
      expect(solid(width * 0.6)).toBe(true);
    }
  }
});

test('the same nine coins arrive in order and separate into two stacks', () => {
  const sample = (t: number) => coins.map((i) => coinAt(stageAt(t), i));
  const full = sample(0.575);
  expect(full.every((p) => p.x === full[0].x)).toBe(true);
  const last = sample(1);
  expect(last.filter((p) => p.x < 0)).toHaveLength(5);
  expect(last.filter((p) => p.x > 0)).toHaveLength(4);
  expect(last[8].y).toBeCloseTo(last[0].y);
  expect(last[5].y).toBeGreaterThan(last[8].y);
  expect(sample(0.575)).toEqual(full);
});

test('the moving discs stay separated throughout the visible fall and transfer', () => {
  // Bound each bevelled disc by a unit cylinder. A gap on any projected
  // axis proves that two discs cannot intersect, even when they overlap on screen.
  function extent(axis: Vector3, normal: Vector3) {
    const cos = Math.abs(axis.dot(normal));
    return Math.sqrt(Math.max(0, 1 - cos * cos)) + 0.126 * cos;
  }
  for (let frame = 0; frame <= 1000; frame++) {
    const stage = stageAt(frame / 1000);
    const visible = coins
      .map((i) => coinAt(stage, i))
      .filter((p) => p.y < 4.85)
      .map((p) => ({
        position: new Vector3(p.x, p.y, p.z).divideScalar(p.size),
        normal: new Vector3(0, 0, 1).applyEuler(new Euler(p.pitch, p.yaw, p.roll)),
      }));
    for (const [i, a] of visible.entries()) {
      for (const b of visible.slice(i + 1)) {
        const d = b.position.clone().sub(a.position);
        const axes = [
          a.normal,
          b.normal,
          new Vector3(1, 0, 0),
          d.clone().normalize(),
          a.normal.clone().cross(b.normal).normalize(),
          d.clone().projectOnPlane(a.normal).normalize(),
          d.clone().projectOnPlane(b.normal).normalize(),
        ];
        const apart = axes.some(
          (axis) => Math.abs(d.dot(axis)) > extent(axis, a.normal) + extent(axis, b.normal),
        );
        if (!apart) throw new Error(`Intersecting coins at frame ${frame}`);
      }
    }
  }
});

test('the fourth payment lifts from the stack and the camera clears the real slot', () => {
  const coin = createFairCoin();
  const ray = new Raycaster();
  const corner = new Vector3();
  for (const [width, height] of [
    [320, 680],
    [390, 844],
    [820, 1180],
    [1440, 900],
    [2560, 720],
    [3840, 720],
  ]) {
    const frame = (progress: number) =>
      exchangeAt(progress, width, height, width >= 832 ? exchangeColumn(width, 56, 48) : 'compact')
        .pieces;
    const paid = frame(0.5);
    const top = paid[lastPayment];
    expect(paid.filter((p) => p.x === top.x && p.y > top.y)).toHaveLength(0);
    const lifted = frame(0.55)[lastPayment];
    expect(lifted.y).toBeGreaterThan(top.y);
    expect(lifted.z).toBeGreaterThan(top.z);
    const last = frame(1)[lastPayment];
    coin.position.set(last.x, last.y, last.z);
    coin.rotation.set(last.pitch, last.yaw, last.roll);
    coin.scale.setScalar(last.size);
    coin.updateMatrixWorld();
    for (const x of [-0.5, 0, 0.5]) {
      for (const y of [-0.5, 0, 0.5]) {
        corner.set(x * width, y * height, 12 * height);
        ray.set(corner, new Vector3(0, 0, -1));
        expect(ray.intersectObject(coin)).toHaveLength(0);
        // The screen is inside the disc, not simply looking past it.
        const local = coin.worldToLocal(corner.setZ(last.z));
        expect(local.length()).toBeLessThan(0.8);
      }
    }
    expect(frame(0.5)).toEqual(paid);
  }
});

test('the loop emerges through the slot before settling clear of the invitation', () => {
  for (const [width, height] of [
    [320, 680],
    [390, 844],
    [820, 1180],
    [832, 620],
    [1440, 1000],
    [2560, 720],
  ]) {
    const wide = width >= 832;
    const layout = wide ? exchangeColumn(width, 56, 48) : 'compact';
    const sample = (t: number) => timelineAt(t / 3, width, height, layout);
    expect(sample(1).pieces).toEqual(exchangeAt(0.5, width, height, layout).pieces);
    expect(sample(1.44).orbit.size).toBe(0);
    const midway = sample(1.67);
    expect(midway.orbit.size).toBeGreaterThan(0);
    for (let i = 46; i <= 100; i++) {
      const { pieces, orbit } = sample(1 + i / 100);
      const portal = pieces[lastPayment];
      // Neither the ribbon nor its moving discs can peek around the outer rim.
      expect(Math.hypot(portal.x, portal.y) + 1.37 * orbit.size).toBeLessThan(portal.size);
      for (const disc of pieces.slice(0, 4)) {
        const extent = Math.hypot(disc.x - portal.x, disc.y - portal.y) + 1.01 * disc.size;
        expect(extent).toBeLessThan(portal.size);
        expect(disc.z + disc.size).toBeLessThan(portal.z);
      }
    }
    const settled = sample(3);
    expect(settled.pieces).toHaveLength(9);
    for (const p of settled.pieces.slice(0, 4)) {
      if (wide) expect(p.x - p.size).toBeGreaterThan(0);
      else expect(p.y - p.size).toBeGreaterThan(0.06 * height);
    }
    expect(sample(1.67)).toEqual(midway);
  }
});

test('the moving stacks and settled loop fit the measured right column at every width', () => {
  for (const [width, inset, gap] of [
    [832, 35, 33],
    [1280, 70, 51],
    [1440, 136, 56],
    [2560, 696, 56],
    [3840, 1336, 56],
  ]) {
    const height = 900;
    const track = exchangeColumn(width, inset, gap);
    const right = width / 2 - inset;
    const left = gap / 2;
    const at = (t: number) => timelineAt(t / 3, width, height, track);
    expect(at(0.55).originX).toBe((left + right) / 2);
    expect(at(3).orbit.x).toBeCloseTo((left + right) / 2);
    const fits = (disc: { x: number; size: number }) =>
      disc.x - disc.size >= left && disc.x + disc.size <= right;
    for (let step = 0; step <= 100; step++) {
      expect(at(step / 100).pieces.every(fits)).toBe(true);
      expect(
        at(2.48 + (0.52 * step) / 100)
          .pieces.slice(0, 4)
          .every(fits),
      ).toBe(true);
    }
  }
});

test('moving coins clear both turns of the twisted ribbon', () => {
  const ribbon = createOrbitRibbon();
  const vertices = ribbon.geometry.getAttribute('position');
  const normal = new Vector3();
  const delta = new Vector3();
  const centre = new Vector3();
  // Work in the ribbon's local space and bound each disc by a cylinder.
  for (let i = 0; i <= 120; i++) {
    const { orbit, pieces } = timelineAt(
      (1.46 + (i * 1.54) / 120) / 3,
      1280,
      720,
      exchangeColumn(1280, 56, 48),
    );
    for (const p of pieces.slice(0, 4)) {
      centre.set(p.x - orbit.x, p.y - orbit.y, p.z - orbit.z).divideScalar(orbit.size);
      normal.set(0, 0, 1).applyEuler(new Euler(p.pitch, p.yaw, p.roll));
      const radius = p.size / orbit.size;
      const cos = Math.cos(orbit.roll);
      const sin = Math.sin(orbit.roll);
      for (let j = 0; j < vertices.count; j++) {
        delta.fromBufferAttribute(vertices, j);
        const { x, y } = delta;
        delta.set(x * cos - y * sin, x * sin + y * cos, delta.z).sub(centre);
        const depth = delta.dot(normal);
        if (Math.abs(depth) < 0.127 * radius && delta.lengthSq() - depth * depth < radius * radius)
          throw new Error(`Ribbon intersects a disc at frame ${i}`);
      }
    }
  }
  ribbon.geometry.dispose();
  ribbon.material.dispose();
});
