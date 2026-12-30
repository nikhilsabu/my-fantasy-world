import * as THREE from 'three';
import type { Air } from '../../lighting/atmosphere';

const VS = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }';
const FS = /* glsl */ `
varying vec3 vD; uniform vec3 zen,hor,sunC,dir; uniform vec4 gnd; uniform float cloud,night,time,sunVis,grey; uniform sampler2D noise;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(hor,zen,1.-pow(1.-y,3.4)); float s=max(dot(d,dir),0.);
  c+=sunC*(pow(s,7.)*.13+pow(s,48.)*.2)*sunVis*(1.-night*.8);
  c+=sunC*smoothstep(.99965,.99985,s)*(night>.6?1.6:14.)*sunVis;
  if(night>.3&&y>.03){ vec2 q=d.xz/(d.y+.35)*90.; vec2 i=floor(q); float r=h21(i); c+=vec3(.8,.88,1.)*step(.985,r)*smoothstep(.32,.0,length(fract(q)-.5))*(night-.3)*(1.-cloud)*fract(r*91.)*1.3; }
  if(d.y>.012){
    vec2 q=d.xz/(d.y+.09); vec2 w=vec2(time*.0022,time*.0009);
    float n=texture2D(noise,q*.052+w).r*.56+texture2D(noise,q*.13+w*1.8).g*.27+texture2D(noise,q*.34+w*2.6).g*.17;
    float cv=smoothstep(.71-cloud*.36,.86-cloud*.3,n)*smoothstep(.012,.16,d.y);
    float n2=texture2D(noise,q*.052+w+dir.xz*.012).r*.56+texture2D(noise,q*.13+w*1.8+dir.xz*.02).g*.27+.085;
    float lit=clamp(.62+(n-n2)*3.4,.0,1.); vec3 cc=mix(mix(zen,hor,.6)*.72,hor*.5+sunC*.62*(1.-night*.94)*(.35+.65*sunVis),lit); cc=mix(cc,hor*(.62+.4*lit),grey); cc+=sunC*pow(s,10.)*.3*sunVis*(1.-night);
    c=mix(c,cc,cv*.93);
  }
  c=mix(c,mix(hor,gnd.rgb,gnd.a),smoothstep(.03,-.02,d.y));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  readonly mesh: THREE.Mesh;
  readonly u = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, cloud: { value: 0 }, night: { value: 0 }, time: { value: 0 }, sunVis: { value: 1 }, grey: { value: 0 }, /** Sunlit ground below the horizon, for the light map only. */ gnd: { value: new THREE.Vector4() }, noise: { value: null as THREE.Texture | null } };
  constructor(noise: THREE.Texture) {
    this.u.noise.value = noise;
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 4), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, depthWrite: false, depthTest: true }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 100;
  }
  update(a: Air, time: number): void {
    const u = this.u; u.zen.value.copy(a.zenith); u.hor.value.copy(a.horizon); u.sunC.value.copy(a.sun); u.dir.value.copy(a.dir);
    u.cloud.value = a.w.cloud; u.night.value = a.night; u.time.value = time; u.sunVis.value = Math.min(1, a.w.sun * 1.2) * (1 - a.w.rain); u.grey.value = a.w.grey;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
