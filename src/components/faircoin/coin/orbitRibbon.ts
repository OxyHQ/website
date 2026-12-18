import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  Vector4,
} from 'three';
import { finish } from './coinDesign';
import { orbitPoint, turn } from './orbit';

// Sweep a softly rounded rectangular profile along the two loops.
// The half-turn joins the inside edge to the outside edge at the seam.
function ribbonGeometry() {
  const steps = 256;
  const sides = 24;
  const vertices: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const axis = new Vector3(0, 0, 1);
  for (let i = 0; i < steps; i++) {
    const u = (turn * i) / steps;
    const centre = orbitPoint(u);
    const tangent = new Vector3(
      Math.cos(u),
      0.88 * Math.cos(2 * u),
      -0.48 * Math.sin(u),
    ).normalize();
    const across = new Vector3().crossVectors(axis, tangent).normalize();
    across.applyAxisAngle(tangent, u / 2 - 0.48 + 0.7 * Math.sin(2 * u));
    const up = new Vector3().crossVectors(tangent, across);
    for (let j = 0; j < sides; j++) {
      const a = (turn * (j + 0.5)) / sides;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const dx = Math.sign(c) * 0.12 + 0.026 * c;
      const dy = Math.sign(s) * 0.014 + 0.026 * s;
      const p = new Vector3(centre.x, centre.y, centre.z)
        .addScaledVector(across, dx)
        .addScaledVector(up, dy);
      const n = across.clone().multiplyScalar(c).addScaledVector(up, s).normalize();
      vertices.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      const row = i * sides;
      const next = ((i + 1) % steps) * sides;
      const flip = i === steps - 1 ? sides / 2 : 0;
      const a0 = row + j;
      const a1 = row + ((j + 1) % sides);
      const b0 = next + ((j + flip) % sides);
      const b1 = next + ((j + flip + 1) % sides);
      indices.push(a0, a1, b1, a0, b1, b0);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

export function createOrbitRibbon() {
  const material = new ShaderMaterial({
    uniforms: {
      enamel: { value: new Color(finish.rim) },
      discs: { value: Array.from({ length: 4 }, () => new Vector4()) },
    },
    vertexShader: `
      varying vec3 n;
      varying vec3 local;
      varying vec3 world;
      void main() {
        n = normalMatrix * normal;
        local = position;
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 n;
      varying vec3 local;
      varying vec3 world;
      uniform vec3 enamel;
      uniform vec4 discs[4];
      void main() {
        vec3 normal = normalize(n);
        vec3 reflected = reflect(vec3(0.,0.,-1.),normal);
        float studio = dot(reflected,normalize(vec3(-.5,.78,.26)));
        float rim = pow(1. - clamp(normal.z,0.,1.),3.);
        float gleam = 1.-smoothstep(.04,.16,abs(studio+.21));
        float light = .2 + .66*smoothstep(-.35,.64,studio) + .32*gleam;
        vec3 silver = vec3(.86,.94,1.)*light;
        silver = mix(silver,enamel,.62*smoothstep(.45,.98,-studio));
        silver += .34*rim + .2*smoothstep(.92,1.,reflected.z);
        float underneath = smoothstep(.0,.48,-local.z);
        silver *= 1. - underneath*(.38+.46*exp(-11.*dot(local.xy,local.xy)));
        // Project a soft shadow on the nearby turn only.
        for(int i = 0; i < 4; i++) {
          vec3 delta = (discs[i].xyz - world) / discs[i].w;
          float proximity = smoothstep(.0,.38,delta.z)*(1.-smoothstep(2.4,4.,delta.z));
          float shadow = 1.-smoothstep(.35,1.55,length(delta.xy + vec2(.09,-.22)));
          silver *= 1. - .62 * proximity * shadow;
        }
        gl_FragColor = vec4(silver,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  return new Mesh(ribbonGeometry(), material);
}
