import {
  type Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector2,
} from 'three';

function reededEdge() {
  // Cut 128 grooves into a single sleeve. The two shoulders cover its ends.
  const edge = new CylinderGeometry(1, 1, 0.174, 128 * 4, 1, true);
  const vertices = edge.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const angle = 2 * Math.PI * edge.attributes.uv.getX(i);
    const radius = Math.cos(128 * angle) > -0.5 ? 1 : 0.982;
    vertices.setX(i, radius * Math.sin(angle));
    vertices.setZ(i, radius * Math.cos(angle));
  }
  edge.computeVertexNormals();
  return edge.rotateX(Math.PI / 2);
}

/** One unit from axle to tread. The coin rolls about local Z. */
export function createBridgeCoin(lime: Color, ink: Color): Group {
  const coin = new Group();
  const enamel = new MeshStandardMaterial({
    color: lime,
    emissive: lime,
    emissiveIntensity: 0.18,
    metalness: 0.22,
    roughness: 0.32,
  });
  const rim = new MeshStandardMaterial({
    color: lime.clone().lerp(ink, 0.24),
    metalness: 0.44,
    roughness: 0.33,
    flatShading: true,
  });
  const relief = new MeshStandardMaterial({ color: ink, metalness: 0.2, roughness: 0.42 });

  // Radius and distance from the centre plane, from the field to the rolled lip.
  const profile = [
    [0, 0.094],
    [0.814, 0.094],
    [0.828, 0.098],
    [0.838, 0.102],
    [0.85, 0.098],
    [0.859, 0.09],
    [0.878, 0.09],
    [0.901, 0.115],
    [0.916, 0.12],
    [0.963, 0.12],
    [0.984, 0.114],
    [0.997, 0.1],
    [1, 0.087],
    [0.976, 0.086],
  ];
  const front = profile.map(([radius, z]) => new Vector2(radius, z));
  const back = profile.map(([radius, z]) => new Vector2(radius, -z));
  const body = new LatheGeometry([...back, ...front.reverse()], 160);
  coin.add(new Mesh(body.rotateX(Math.PI / 2), enamel), new Mesh(reededEdge(), rim));

  // The two sloping counters of FAIRWallet's FairCoinMark, in unit coordinates.
  const bars = [-1, 1].map((side) => {
    const bar = new Shape();
    const x = -0.027 * side;
    const y = 0.26 * side;
    bar.moveTo(x - 0.598, y + 0.018);
    bar.lineTo(x + 0.57, y + 0.226);
    bar.lineTo(x + 0.598, y - 0.018);
    bar.lineTo(x - 0.57, y - 0.226);
    bar.closePath();
    return bar;
  });
  const mark = new ExtrudeGeometry(bars, {
    depth: 0.025,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  mark.translate(0, 0, 0.094);
  const stamp = new Mesh(mark, relief);
  coin.add(stamp, stamp.clone().rotateY(Math.PI));
  return coin;
}
