import * as THREE from 'three';

export const SUN = new THREE.Vector3(-0.62, 0.62, 0.42).normalize();
export const HAZE = new THREE.Color('#b9cbd0');
export const shared = { time: { value: 0 } };

/** Draws a surface as if it lay a little closer to the camera, so that roads win over simplified distant ground without moving on screen. */
export const nearer = (k: number) => `
  #include <project_vertex>
  { vec4 pulled = projectionMatrix * vec4(mvPosition.xyz * ${(1 - k).toFixed(5)}, 1.0); gl_Position.z = pulled.z / pulled.w * gl_Position.w; }`;

export const NOISE = /* glsl */`
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return vnoise(p) * .55 + vnoise(p * 2.13 + 7.1) * .29 + vnoise(p * 4.31 + 3.7) * .16; }`;

type Patch = { vertexHead?: string; vertex?: string; project?: number; head?: string; colour: string; uniforms?: Record<string, THREE.IUniform> };
/** A lit, matte material whose colour comes from a small piece of shader code. `site` is the world position. */
export function matte(patch: Patch, params: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial(params);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, patch.uniforms);
    s.vertexShader = `varying vec3 site;\n${patch.vertexHead ?? ''}\n${s.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n site = (modelMatrix * vec4(position, 1.0)).xyz;\n${patch.vertex ?? ''}`);
    if (patch.project) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', nearer(patch.project));
    s.fragmentShader = `varying vec3 site;\n${NOISE}\n${patch.head ?? ''}\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; float far = length(site - cameraPosition);\n${patch.colour}\n diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => patch.colour + (patch.project ?? '') + (patch.vertex ?? '');
  return m;
}

/** Colour of the countryside beyond the mapped square. The square fades into it at its edge. */
export const COUNTRY = /* glsl */`
  vec3 country(vec2 p) { float w = fbm(p * .0032 + 2.0), v = fbm(p * .021), s = vnoise(p * .0011 + 5.0);
    vec3 k = mix(vec3(.034, .092, .026), vec3(.082, .158, .050), smoothstep(.34, .66, w)); k = mix(k, vec3(.150, .190, .065), smoothstep(.62, .8, fbm(p * .0024 + 31.0)) * .7); return k * (.62 + v * .5 + s * .3); }`;
