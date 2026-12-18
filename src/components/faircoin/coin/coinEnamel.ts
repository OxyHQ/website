import { Color, ShaderMaterial, Vector2 } from 'three';
import { finish, slotShape } from './coinDesign';

/** Soft studio lighting for the translucent green finish. The mesh supplies
 * the silhouette and the apertures. The face has a shallow optical dome. */
export function coinEnamel() {
  const radians = (slotShape.angle * Math.PI) / 180;
  return new ShaderMaterial({
    uniforms: {
      exposure: { value: 1 },
      edgeFill: { value: 0.46 },
      lime: { value: new Color(finish.field) },
      leaf: { value: new Color(finish.enamel) },
      frost: { value: new Color(finish.beam) },
      axis: { value: new Vector2(Math.cos(radians), Math.sin(radians)) },
      centre: { value: new Vector2(-slotShape.dx, slotShape.dy) },
      halfSlot: { value: new Vector2(slotShape.width / 2, slotShape.height / 2) },
      corner: { value: slotShape.corner },
    },
    vertexShader: `
      varying vec2 local;
      varying vec3 n;
      varying vec3 radial;
      void main(){
        local=position.xy;
        n=normalize(normalMatrix * normal);
        radial=mat3(modelViewMatrix) * vec3(position.xy,0.) / length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 local;
      varying vec3 n;
      varying vec3 radial;
      uniform vec3 lime,leaf,frost;
      uniform vec2 axis,centre,halfSlot;
      uniform float corner,exposure,edgeFill;

      float slotDistance(vec2 p) {
        vec2 q=abs(vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)))) - halfSlot + corner;
        return length(max(q,0.))+min(max(q.x,q.y),0.)-corner;
      }

      void main(){
        float lip = min(1.-length(local),min(slotDistance(local-centre),slotDistance(local+centre)));
        vec3 normal=normalize(n + radial*0.24);
        float facing=clamp(normal.z,0.,1.);
        float altitude=radial.y-0.34*radial.x;
        float key=dot(normal,normalize(vec3(-0.47,0.68,0.71)));
        float diffuse=clamp(0.56 + altitude*0.61 + 0.10*key,0.,1.);
        vec3 tint=mix(leaf,lime,diffuse);
        tint=mix(tint,frost,0.56*smoothstep(0.54,1.15,altitude));
        tint*=0.45+0.55*facing;
        // Narrow rim reflection and a broad softbox that moves with the light.
        float rim=1.-smoothstep(0.002,0.091,lip);
        float gleam=exp(-pow(abs(lip-0.014)*148.,2.));
        float gloss=pow(max(0.,dot(normal,normalize(vec3(-0.27,0.29,0.92)))),54.);
        tint=mix(tint,frost,edgeFill*rim);
        tint+=vec3(0.52,0.56,0.49)*gleam+vec3(0.18,0.23,0.15)*gloss;
        gl_FragColor=vec4(tint*exposure,1.);
        #include <colorspace_fragment>
      }
    `,
  });
}
