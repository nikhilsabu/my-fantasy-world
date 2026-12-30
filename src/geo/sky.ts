import * as THREE from 'three';
import { HAZE, NOISE, SUN, shared } from './shading';

export function buildSky() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { sun: { value: SUN }, haze: { value: HAZE }, time: shared.time },
    vertexShader: 'varying vec3 dir; void main() { dir = position; vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = vec4(q.xy, 0.0, q.w); }',
    fragmentShader: `uniform vec3 sun, haze; uniform float time; varying vec3 dir; ${NOISE}
      void main() { vec3 d = normalize(dir); float h = max(d.y, 0.0); vec3 c = mix(haze, vec3(.13, .30, .56), pow(h, .52)); float s = max(dot(d, sun), 0.0);
        c += vec3(.9, .62, .32) * pow(s, 14.0) * .22 + vec3(1.0, .9, .7) * pow(s, 1400.0) * 6.0;
        if (d.y > .02) { vec2 q = d.xz / (d.y + .12) * 1.3 + time * .002; float k = smoothstep(.50, .78, fbm(q) * .8 + fbm(q * 3.1) * .25) * smoothstep(.02, .22, d.y); c = mix(c, vec3(.93, .92, .89), k * .72); }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -10; mesh.frustumCulled = false; return mesh;
}
