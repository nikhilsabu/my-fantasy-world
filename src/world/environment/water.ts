import * as THREE from 'three';
import { WORLD } from '../../config/world';
import type { Air } from '../../lighting/atmosphere';
import type { WorldPlan } from '../generation/plan';

/** One quad covers river, backwater and sea. Depth comes from the terrain height map. */
export class Water {
  readonly mesh: THREE.Mesh;
  private u;
  constructor(plan: WorldPlan, normals: THREE.Texture, fancy: boolean) {
    const n = plan.heightN, half = new Uint16Array(n * n);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(plan.heights[i]!);
    const bed = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType); bed.magFilter = bed.minFilter = THREE.LinearFilter; bed.needsUpdate = true;
    this.u = { bed: { value: bed }, nor: { value: normals }, time: { value: 0 }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, fogK: { value: 0.001 }, rain: { value: 0 }, light: { value: 1 }, size: { value: WORLD.size } };
    const g = new THREE.PlaneGeometry(16000, 16000, 1, 1); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, defines: fancy ? { FANCY: 1 } : {},
      vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: /* glsl */ `
varying vec3 w; uniform sampler2D bed,nor; uniform vec3 zen,hor,sun,dir; uniform float time,fogK,rain,light,size;
void main(){
  vec3 V=cameraPosition-w; float D=length(V); V/=D; vec2 uv=w.xz/size+.5; bool inside=uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.;
  float depth=inside?max(0.,-texture2D(bed,(uv*(size/4.)+.5)/(size/4.+1.)).r):4.;
  vec2 f=vec2(-time*.012,time*.006); vec3 n=texture2D(nor,w.xz*.021+f).xyz-.5;
  #ifdef FANCY
  n+=texture2D(nor,w.xz*.067-f*1.7).xyz-.5; n+=(texture2D(nor,w.xz*.23+f*4.).xyz-.5)*.7;
  #endif
  n.xy*=(.5+rain*.8)*mix(1.,.25,smoothstep(80.,900.,D)); vec3 N=normalize(vec3(n.x,1.,n.y)); 
  float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 sky=mix(hor,zen,1.-pow(1.-R.y,3.));
  vec3 deep=vec3(.022,.062,.052),shal=vec3(.145,.14,.075); vec3 body=mix(shal,deep,smoothstep(0.,2.6,depth))*light;
  vec3 c=mix(body,sky*.86,fr); vec3 H=normalize(V+dir); c+=sun*pow(max(dot(N,H),0.),360.)*2.2; c+=sun*pow(max(dot(N,H),0.),40.)*.05;
  #ifdef FANCY
  float foam=smoothstep(.34,.02,depth+n.x*.32+.05*sin(time*.9+w.x*.2))*step(.001,depth); c=mix(c,vec3(.62,.62,.55)*light,foam*.32);
  #endif
  float a=mix(.5,.96,smoothstep(.0,1.3,depth)); a=max(a,fr); c=mix(hor,c,exp(-pow(D*fogK,2.)));
  gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.renderOrder = 5; this.mesh.frustumCulled = false;
  }
  update(a: Air, time: number, fog: number): void {
    const u = this.u; u.time.value = time; u.zen.value.copy(a.zenith); u.hor.value.copy(a.horizon); u.sun.value.copy(a.sun).multiplyScalar(Math.min(1.4, a.sunI * 0.4)); u.dir.value.copy(a.dir); u.fogK.value = fog; u.rain.value = a.w.rain; u.light.value = 0.18 + a.sunI * 0.3 + (1 - a.night) * 0.25;
  }
  dispose(): void { this.u.bed.value.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
