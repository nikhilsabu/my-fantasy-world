import * as THREE from 'three';

/** Rain streaks that wrap around the camera on the GPU. */
export class Rain {
  readonly mesh: THREE.LineSegments;
  private u = { time: { value: 0 }, amount: { value: 0 }, cam: { value: new THREE.Vector3() }, col: { value: new THREE.Color(0.7, 0.75, 0.8) } };
  constructor(count = 5200) {
    const p = new Float32Array(count * 6), e = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { const x = Math.random() * 44, y = Math.random() * 26, z = Math.random() * 44; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: 'attribute float e; uniform float time,amount; uniform vec3 cam; varying float a; void main(){ vec3 s=vec3(44.,26.,44.); float id=fract(position.x*7.13+position.z*3.7); vec3 p=position; p.y-=time*(17.+5.*id); p.x+=time*2.; p=mod(p-cam,s)-s*.5+cam; p.y+=e*.62; p.x-=e*.07; a=step(id,amount)*(.1+.2*(1.-e)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'varying float a; uniform vec3 col; void main(){ if(a<.01)discard; gl_FragColor=vec4(col,a); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  update(t: number, amount: number, cam: THREE.Vector3, light: number): void { this.mesh.visible = amount > 0.02; this.u.time.value = t; this.u.amount.value = amount; this.u.cam.value.copy(cam); this.u.col.value.setRGB(0.7, 0.75, 0.8).multiplyScalar(light); }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
