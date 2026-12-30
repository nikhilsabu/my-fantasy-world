import * as THREE from 'three';
import { GRADE } from './shaderChunks';

const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const HEAD = 'precision highp float; varying vec2 v;';

/** Ambient occlusion from the depth buffer alone, so leaves and instances need no second pass. */
const AO = /* glsl */ `${HEAD}
uniform highp sampler2D depth; uniform vec2 px; uniform mat4 proj,inv; uniform float radius;
vec3 at(vec2 u){ vec4 p=inv*vec4(vec3(u,texture2D(depth,u).r)*2.-1.,1.); return p.xyz/p.w; }
void main(){
  float d=texture2D(depth,v).r; vec3 p=at(v); if(d>=1.||-p.z>110.){ gl_FragColor=vec4(1.,min(-p.z,1000.),0.,1.); return; }
  // The nearer neighbour on each axis gives a normal that does not smear across edges.
  vec3 l=p-at(v-vec2(px.x,0.)),r=at(v+vec2(px.x,0.))-p,b=p-at(v-vec2(0.,px.y)),t=at(v+vec2(0.,px.y))-p;
  vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,R=radius*proj[1][1]*.5/max(-p.z,.4),o=0.; R=min(R,.22);
  for(int i=0;i<SAMPLES;i++){ float k=(float(i)+.5)/float(SAMPLES),q=a+float(i)*2.39996; vec2 u=v+vec2(cos(q)*proj[0][0]/proj[1][1],sin(q))*k*R; vec3 w=at(u)-p; float m=dot(w,w); o+=max(0.,dot(n,w)-.012-.0025*-p.z)/(m+.02)*smoothstep(radius*radius*1.6,0.,m)*sqrt(m)*1.0; }
  gl_FragColor=vec4(clamp(1.-o*STRENGTH/float(SAMPLES),0.,1.),min(-p.z,1000.),0.,1.);
}`;
const BLUR = /* glsl */ `${HEAD} uniform sampler2D map; uniform vec2 px;
void main(){ vec2 c=texture2D(map,v).rg; float s=c.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0)continue; vec2 q=texture2D(map,v+px*float(i)).rg; float k=exp(-abs(q.g-c.g)*(6./(.3+c.g*.12)))*(1.-abs(float(i))*.2); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`;
const DOWN = /* glsl */ `${HEAD} uniform sampler2D map; uniform vec2 px; uniform float cut;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++)c+=min(texture2D(map,v+px*vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)).rgb,vec3(24.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*max(0.,l-cut)/max(l,1e-4),1.); }`;
const UP = /* glsl */ `${HEAD} uniform sampler2D map; uniform vec2 px;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++)c+=texture2D(map,v+px*vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)).rgb; gl_FragColor=vec4(c*.25,1.); }`;
const FINAL = /* glsl */ `${HEAD} uniform sampler2D map,ao,glow; uniform float toneMappingExposure,bloom,haze;
#define saturate(a) clamp(a,0.,1.)
vec3 RRTAndODTFit(vec3 v){ return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); }
vec3 ACESFilmicToneMapping(vec3 c){ const mat3 A=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777)),B=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602)); return saturate(B*RRTAndODTFit(A*(c*toneMappingExposure/.6))); }
${GRADE}
void main(){
  vec3 c=texture2D(map,v).rgb; vec2 o=texture2D(ao,v).rg; float k=mix(1.,o.r,smoothstep(100.,30.,o.g)*exp(-o.g*haze)); c*=mix(vec3(k),vec3(1.),.35*smoothstep(.5,2.5,dot(c,vec3(.33))));
  c+=texture2D(glow,v).rgb*bloom; c=CustomToneMapping(c); vec2 q=v-.5; c*=1.-dot(q,q)*.16;
  c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),c)); c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`;

/** Ambient occlusion, a very light bloom and dithering, for the High and Cinematic settings. */
export class PostEffects {
  private quad = new THREE.Mesh(new THREE.BufferGeometry(), undefined as unknown as THREE.Material); private scene = new THREE.Scene(); private cam = new THREE.Camera();
  private main: THREE.WebGLRenderTarget; private ao: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]; private mips: THREE.WebGLRenderTarget[];
  private m: Record<'ao' | 'blur' | 'down' | 'up' | 'final', THREE.ShaderMaterial>; private size = new THREE.Vector2(); private last = new THREE.Vector2();

  constructor(private gl: THREE.WebGLRenderer, private full: boolean) {
    this.quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const half = { type: THREE.HalfFloatType, depthBuffer: false }, t = () => new THREE.WebGLRenderTarget(1, 1, half);
    this.main = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    this.ao = [t(), t()]; this.mips = [t(), t(), t(), t(), t()];
    const mat = (fragmentShader: string, u: Record<string, unknown>, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), defines, depthTest: false, depthWrite: false, toneMapped: false });
    const px = () => new THREE.Vector2();
    this.m = {
      ao: mat(AO, { depth: null, px: px(), proj: new THREE.Matrix4(), inv: new THREE.Matrix4(), radius: 1.3 }, { SAMPLES: full ? 20 : 11, STRENGTH: '1.9' }),
      blur: mat(BLUR, { map: null, px: px() }), down: mat(DOWN, { map: null, px: px(), cut: 0 }), up: mat(UP, { map: null, px: px() }),
      final: mat(FINAL, { map: null, ao: null, glow: null, toneMappingExposure: 1, bloom: 0.045, haze: 0 }),
    };
    this.m.up.blending = THREE.CustomBlending; this.m.up.blendSrc = THREE.OneFactor; this.m.up.blendDst = THREE.OneFactor;
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, set: Record<string, unknown>): void {
    for (const [k, v] of Object.entries(set)) m.uniforms[k]!.value = v;
    this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.scene, this.cam);
  }
  private fit(): void {
    this.gl.getDrawingBufferSize(this.size); const { x, y } = this.size; if (this.last.equals(this.size)) return; this.last.copy(this.size);
    this.main.setSize(x, y); const k = this.full ? 1 : 2; for (const t of this.ao) t.setSize(Math.ceil(x / k), Math.ceil(y / k)); this.mips.forEach((t, i) => t.setSize(Math.max(2, x >> (i + 1)), Math.max(2, y >> (i + 1))));
  }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, haze: number): void {
    const { gl, main, ao, mips, m } = this, clear = gl.autoClear; this.fit();
    gl.setRenderTarget(main); gl.render(scene, cam); gl.autoClear = false;
    const px = new THREE.Vector2(1 / ao[0].width, 1 / ao[0].height);
    this.pass(m.ao, ao[0], { depth: main.depthTexture, px, proj: cam.projectionMatrix, inv: cam.projectionMatrixInverse });
    this.pass(m.blur, ao[1], { map: ao[0].texture, px: new THREE.Vector2(px.x, 0) }); this.pass(m.blur, ao[0], { map: ao[1].texture, px: new THREE.Vector2(0, px.y) });
    let from = main.texture, w = main.width, h = main.height;
    mips.forEach((t, i) => { this.pass(m.down, t, { map: from, px: new THREE.Vector2(0.5 / w, 0.5 / h), cut: i ? 0 : 1.15 }); from = t.texture; w = t.width; h = t.height; });
    for (let i = mips.length - 1; i > 0; i--) this.pass(m.up, mips[i - 1]!, { map: mips[i]!.texture, px: new THREE.Vector2(0.75 / mips[i]!.width, 0.75 / mips[i]!.height) });
    this.pass(m.final, null, { map: main.texture, ao: ao[0].texture, glow: mips[0]!.texture, toneMappingExposure: gl.toneMappingExposure, haze });
    gl.autoClear = clear;
  }
  dispose(): void { this.main.depthTexture?.dispose(); for (const t of [this.main, ...this.ao, ...this.mips]) t.dispose(); for (const x of Object.values(this.m)) x.dispose(); this.quad.geometry.dispose(); }
}
