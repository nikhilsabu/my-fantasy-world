import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import albedo1k from '../assets/textures/albedo-1024.ktx2?url';
import albedoHalf from '../assets/textures/albedo-512.ktx2?url';
import relief from '../assets/textures/relief-512.ktx2?url';
import { SURFACES } from './surfaceData';

export type Surface = (typeof SURFACES)[number]['name'];
export interface SurfaceMaps { albedo: THREE.CompressedArrayTexture; relief: THREE.CompressedArrayTexture }

const urls = { 512: albedoHalf, 1024: albedo1k };
let size: 512 | 1024 | 0 = 0, maps: Promise<SurfaceMaps> | null = null;

/** Photographed surfaces, one array layer each. Only one colour size is kept in memory. */
export function loadSurfaces(gl: THREE.WebGLRenderer, want: 512 | 1024): Promise<SurfaceMaps> {
  if (maps && size === want) return maps;
  const old = maps; size = want;
  const loader = new KTX2Loader().detectSupport(gl), get = async (url: string) => {
    const t = (await loader.loadAsync(url)) as THREE.CompressedArrayTexture;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = want === 512 ? 4 : 8; t.needsUpdate = true;
    return t;
  };
  const next = (async () => {
    const [albedo, r] = await Promise.all([get(urls[want]), old ? old.then((o) => o.relief, () => get(relief)) : get(relief)]);
    r.anisotropy = albedo.anisotropy; loader.dispose(); void old?.then((o) => o.albedo.dispose(), () => { /* it never loaded */ });
    return { albedo, relief: r };
  })();
  // A failed download may be tried again when the setting changes.
  next.catch(() => { if (maps === next) { maps = null; size = 0; } });
  return (maps = next);
}

const f = (n: number) => n.toFixed(4), n = SURFACES.length;
/**
 * Shader side. `detail` lays a photographed surface over the colour c, which is
 * the paint of the object: vary sets how much of the photograph's light and dark
 * shows, hue how much of its own colour. p is in metres, T and B span the surface.
 * It also tilts cNor, sets cRough and leaves the relief height in cH.
 */
export const SURFACE_GLSL = /* glsl */ `
uniform mediump sampler2DArray uAlb; uniform mediump sampler2DArray uSurf;
${SURFACES.map((s, i) => `const int L_${s.name}=${i};`).join('')}
const float REP[${n}]=float[${n}](${SURFACES.map((s) => f(1 / s.metres)).join(',')});
const vec3 MEAN[${n}]=vec3[${n}](${SURFACES.map((s) => `vec3(${s.mean.map(f).join(',')})`).join(',')});
float cH=.5; float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void lay(inout vec3 c,int l,vec4 a,vec4 r,vec3 T,vec3 B,float bump,float vary,float hue){
  vec2 n=(r.xy*2.-1.)*bump; cNor+=T*n.x+B*n.y; cH=r.w; cRough=r.z;
  c=mix(c*mix(1.,lum(a.rgb)/lum(MEAN[l]),vary),a.rgb,hue);
}
void detail(inout vec3 c,int l,vec2 p,vec3 T,vec3 B,float bump,float vary,float hue){
  vec3 u=vec3(vec2(p.x,-p.y)*REP[l],float(l)); lay(c,l,texture(uAlb,u),texture(uSurf,u),T,B,bump,vary,hue);
}
/** For large areas: two shifted copies mixed by noise, so the repeat does not show. */
void spread(inout vec3 c,int l,vec2 p,vec3 T,vec3 B,float bump,float vary,float hue,float mixer){
#ifdef SIMPLE
  detail(c,l,p,T,B,bump,vary,hue);
#else
  vec3 u=vec3(vec2(p.x,-p.y)*REP[l],float(l)),v=vec3(vec2(-u.y,u.x)*.83+vec2(.37,.61),u.z); vec4 a0=texture(uAlb,u),r0=texture(uSurf,u),a1=texture(uAlb,v),r1=texture(uSurf,v); r1.xy=vec2(r1.y,1.-r1.x);
  float k=smoothstep(.35,.65,mixer+(r1.w-r0.w)*.3); lay(c,l,mix(a0,a1,k),mix(r0,r1,k),T,B,bump,vary,hue);
#endif
}
/** A cover, stain or scatter of leaves placed on top. Returns how much of the surface it hides. */
float decal(inout vec3 c,int l,vec2 u,vec3 T,vec3 B,float bump,float k){
  vec3 q=vec3(u,float(l)); vec4 a=texture(uAlb,q); float o=a.a*k; if(o<.02)return 0.; vec4 r=texture(uSurf,q); c=mix(c,a.rgb,o); cNor=mix(cNor,(T*(r.x*2.-1.)+B*(r.y*2.-1.))*bump,o); cRough=mix(cRough,r.z,o); return o;
}
/** Fallen leaves. amount 0..1 is the share of them that lies here. */
void litter(inout vec3 c,vec2 p,vec3 T,vec3 B,float amount,float k){
  vec3 q=vec3(p*REP[L_leaves],float(L_leaves)); vec4 a=texture(uAlb,q); float o=smoothstep(.3,.6,a.a)*k; if(o<.02)return; float id=texture(uSurf,q).w; o*=1.-smoothstep(amount-.02,amount+.02,id); c=mix(c,a.rgb,o); cRough=mix(cRough,.7,o);
}`;
