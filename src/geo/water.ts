import * as THREE from 'three';
import type { Geo } from './data';
import { HAZE, NOISE, SUN, nearer, shared } from './shading';

/** Rivers fall towards the west on the levels of the elevation model. Ponds are still. Colour follows the depth to the bed below. */
export function buildWater(geo: Geo, heightMap: THREE.Texture) {
  const { v, i } = geo.water, n = v.length / 6, p = new Float32Array(n * 3), f = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { p.set(v.subarray(k * 6, k * 6 + 3), k * 3); f.set(v.subarray(k * 6 + 3, k * 6 + 6), k * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aFlow', new THREE.BufferAttribute(f, 3)); g.setIndex(new THREE.BufferAttribute(i, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { bed: { value: null }, sun: { value: SUN }, haze: { value: HAZE } }]),
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      attribute vec3 aFlow; varying vec3 site, flow;
      void main() { site = position; flow = aFlow; vec3 transformed = position; ${nearer(.003)}
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform float time; uniform sampler2D bed; uniform vec3 sun, haze; varying vec3 site, flow; ${NOISE}
      float swell(vec2 q, vec2 d, float s) { vec2 a = vec2(dot(q, d), dot(q, vec2(-d.y, d.x))); return vnoise(a * vec2(.22, .5) - vec2(time * s, 0.0)) * .6 + vnoise(a * vec2(.7, 1.3) - vec2(time * s * 1.9, 3.0)) * .4; }
      void main() {
        float depth = site.y - texture2D(bed, (site.xz / ${geo.map.size.toFixed(1)} + .5) * ${((geo.map.grid - 1) / geo.map.grid).toFixed(6)} + ${(.5 / geo.map.grid).toFixed(6)}).r;
        if (max(abs(site.x), abs(site.z)) > 2990.0) depth = 3.0;
        vec3 ray = cameraPosition - site; float far = length(ray); ray /= far;
        vec2 d = length(flow.xy) > .1 ? normalize(flow.xy) : vec2(1.0, 0.0); float s = .12 + flow.z * .5, e = .35;
        float calm = 1.0 - smoothstep(120.0, 1500.0, far) * .85, h = swell(site.xz, d, s), hx = swell(site.xz + vec2(e, 0.0), d, s), hz = swell(site.xz + vec2(0.0, e), d, s);
        vec3 nrm = normalize(vec3((h - hx) / e * .33 * calm, 1.0, (h - hz) / e * .33 * calm));
        float fres = .03 + .97 * pow(1.0 - max(dot(nrm, ray), 0.0), 5.0);
        vec3 r = reflect(-ray, nrm); vec3 sky = mix(vec3(.60, .70, .74), vec3(.16, .32, .52), pow(clamp(r.y, 0.0, 1.0), .55));
        float broad = fbm(site.xz * vec2(.012, .012) + flow.xy * -time * .004);
        vec3 body = mix(vec3(.115, .185, .10), vec3(.022, .125, .118), smoothstep(.1, 3.2, depth)) * (.8 + broad * .42);
        body += vec3(.02, .045, .035) * (h - .5) * calm;
        vec3 c = mix(body, sky, min(fres, .85));
        c += vec3(1.0, .86, .62) * pow(max(dot(r, sun), 0.0), 240.0) * 1.5 * calm;
        float line = smoothstep(.02, .10, depth) * (1.0 - smoothstep(.12, .30, depth)); c += vec3(.10, .10, .08) * line * (1.0 - smoothstep(80.0, 400.0, far));
        gl_FragColor = vec4(c, smoothstep(-.02, .12, depth) * mix(.72, .97, smoothstep(0.0, 1.6, depth)));
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.uniforms.bed.value = heightMap; m.uniforms.time = shared.time;
  const mesh = new THREE.Mesh(g, m); mesh.name = 'water'; mesh.renderOrder = 2; return mesh;
}
