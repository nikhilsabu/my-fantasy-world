import * as THREE from 'three';
import { foliageAtlas, glowTexture, noiseTexture, signAtlas, waterNormals } from './textures';

/** Uniforms shared by every world material. */
export const shared = {
  uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.3 }, uNoise: { value: null as THREE.Texture | null }, uSigns: { value: null as THREE.Texture | null },
};
type Patch = { vHead: string; vBody: string; fHead: string; fColor: string };

function patch(m: THREE.Material, p: Patch, key: string): void {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${p.vHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.vBody}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uNight,uWet,uTime; uniform sampler2D uNoise,uSigns; float cRough=.9; float cMetal=0.; vec3 cEmis=vec3(0.);\nvec3 lin(vec3 c){return c*c*(c*.305306011+.682171111)+c*.012522878;}\nfloat h21(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\nfloat band(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}\n${p.fHead}`)
      .replace('#include <color_fragment>', p.fColor)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cEmis;');
  };
  m.customProgramCacheKey = () => key;
}

const CITY: Patch = {
  vHead: 'attribute vec4 tint; attribute vec4 surf; varying vec3 vTint; varying vec2 vMuv; varying vec3 vWp; varying vec3 vWn; flat varying vec2 vSurf;',
  vBody: 'vTint=tint.rgb; vSurf=surf.xy; vMuv=uv; vWp=(modelMatrix*vec4(position,1.)).xyz; vWn=normalize(mat3(modelMatrix)*normal);',
  fHead: 'varying vec3 vTint; varying vec2 vMuv; varying vec3 vWp; varying vec3 vWn; flat varying vec2 vSurf;',
  fColor: /* glsl */ `
  {
    int ty=int(vSurf.x+.5); float seed=vSurf.y;
    vec3 c=lin(vTint); vec3 wn=normalize(vWn);
    vec2 tang=normalize(vec2(-wn.z,wn.x)+1e-4); float along=dot(vWp.xz,tang);
    vec2 pl=abs(wn.y)>.6?vWp.xz:vec2(along,vWp.y);
    vec4 nz=texture2D(uNoise,pl*.043); vec4 nf=texture2D(uNoise,pl*.31);
    vec2 fw=fwidth(vMuv); float aa=max(fw.x,fw.y); float dist=length(vWp-cameraPosition); float near=1.-smoothstep(60.,150.,dist);
    vec3 sgn=texture2D(uSigns,ty==16?vMuv:vec2(.5)).rgb;
    if(ty==0||ty==1||ty==17){
      float st=texture2D(uNoise,vec2(along*.09,vWp.y*.012)).g; c*=.9+.2*nz.r; if(abs(wn.y)<.5)c*=mix(1.,.72+.5*st,.55); c*=.94+.12*nf.b;
      if(ty==17){float s=fract(along*2.4);float w=fwidth(along*2.4);c*=mix(1.,.66+.34*smoothstep(.0,.0+w+.12,abs(s-.5)),clamp(1.4-w*1.6,0.,1.));}
    }
    if(ty==1){
      vec2 f=fract(vMuv),id=floor(vMuv); vec2 w=max(fw,vec2(.004)); float r=h21(id+seed*3.7);
      float open=band(f.x,.24,.76,w.x)*band(f.y,.3,.76,w.y); float frame=band(f.x,.2,.8,w.x)*band(f.y,.26,.8,w.y);
      float mull=1.-band(f.x,.487,.513,w.x)*.9; float shade=band(f.x,.14,.86,w.x)*band(f.y,.8,.84,w.y);
      float keep=clamp(1.25-aa*1.15,0.,1.);
      vec3 gl=mix(vec3(.018,.026,.03),vec3(.09,.075,.055),step(.62,r)*.7); gl+=vec3(.05,.07,.085)*smoothstep(.3,.76,f.y)*.6;
      vec3 wc=c; c=mix(c,wc*1.12+.03,shade*.7); c=mix(c,vec3(.62,.58,.5)*.55+.12*step(.5,fract(seed*.37)),frame*(1.-open)*.8); c=mix(c,gl,open*mull);
      c*=1.-.35*band(f.x,.2,.84,w.x)*band(f.y,.72,.8,w.y)*(1.-shade);
      c=mix(mix(wc,gl,.2),c,keep); cRough=mix(.9,.25,open*keep);
      float lit=step(r,.42)*uNight; vec3 lc=mix(vec3(1.,.72,.38),vec3(.86,.92,1.),step(.3,r)); cEmis+=lc*lit*mix(.16,open*mull*(.5+.5*f.y),keep)*.85;
    } else if(ty==2){
      vec2 f=fract(vMuv),id=floor(vMuv); vec2 w=max(fw,vec2(.004)); float r=h21(id+seed*1.3); float keep=clamp(1.25-aa*1.1,0.,1.);
      float fr=1.-band(f.x,.04,.96,w.x)*band(f.y,.05,.95,w.y); float sp=band(f.y,.0,.2,w.y);
      c*=.55+.35*r*keep; c=mix(c,c*.45,sp*keep); c=mix(c,vec3(.32,.34,.35),fr*keep*.8); cRough=.12+.3*fr; cMetal=.35;
      float lit=step(h21(vec2(floor(id.x*.34),id.y)+seed),.5)*uNight; cEmis+=vec3(1.,.86,.62)*lit*(1.-fr*keep)*(1.-sp)*.42;
    } else if(ty==3||ty==12){
      float sl=max(.25,length(wn.xz)); float row=vWp.y/sl*(ty==3?3.1:5.),col=along*(ty==3?4.2:9.); float w=fwidth(row)+fwidth(col); float k=clamp(1.3-w*1.2,0.,1.);
      float a=fract(row),b=fract(col+.5*floor(row)); float tile=(.62+.38*smoothstep(0.,.35,a))*(.72+.28*sin(b*3.1416)); float v=h21(vec2(floor(row),floor(col+.5*floor(row))));
      c*=mix(.8,tile*(.82+.36*v),k); c*=.72+.56*nz.r; c=mix(c,vec3(.07,.075,.035),smoothstep(.54,.8,nz.a)*.5); cRough=.86;
    } else if(ty==4){
      float s=along*3.6; if(abs(wn.y)>.75)s=vWp.x*3.6; float w=fwidth(s); c*=mix(1.,.74+.26*sin(s*6.2832)*.5+.13,clamp(1.2-w*1.5,0.,1.)); c=mix(c,vec3(.17,.07,.035),smoothstep(.58,.86,nz.a)*.42); cRough=.55; cMetal=.25;
    } else if(ty==5){ cRough=.08; cMetal=.1; c*=.8+.4*nz.r; }
    else if(ty==6){ cEmis+=c*(uNight*4.+.02); }
    else if(ty==7){
      vec2 g=vWp.xz*1.65; g.x+=.5*floor(mod(g.y,2.)); vec2 f=fract(g),w=fwidth(g); float ln=1.-band(f.x,.03,.97,w.x+.01)*band(f.y,.03,.97,w.y+.01); float k=clamp(1.2-max(w.x,w.y)*1.3,0.,1.);
      c*=mix(1.,.86+.24*h21(floor(g)),k); c*=1.-.35*ln*k; c*=.74+.5*nz.r; cRough=mix(.92,.35,uWet);c*=1.-.35*uWet;
    } else if(ty==8){
      vec2 f=vec2(fract(vMuv.x),vMuv.y),id=vec2(floor(vMuv.x),seed); vec2 w=max(fw,vec2(.004)); float r=h21(id*1.7+.3); vec3 wall=c*lin(vec3(.93,.88,.78))*(.85+.3*nz.r);
      float op=band(f.x,.05,.95,w.x)*band(f.y,.0,.74,w.y); vec3 inn;
      if(r<.27){ float s=f.y*26.; float ws=fwidth(s); inn=mix(vec3(.17,.2,.23),lin(vec3(.36+.3*fract(r*37.),.42,.46)),fract(r*91.))*mix(.85,.7+.3*abs(sin(s*3.1416)),clamp(1.-ws,0.,1.)); cRough=.6; }
      else { vec2 q=vec2(f.x*11.,f.y*9.5); vec2 qi=floor(q),qf=fract(q); float g=h21(qi+seed); vec3 goods=lin(vec3(.35+.6*h21(qi+1.),.28+.55*h21(qi+2.),.2+.5*h21(qi+3.))); float shelf=step(.16,qf.y)*step(.08,qf.x)*step(.18,g); float kq=clamp(1.2-max(fwidth(q).x,fwidth(q).y)*1.2,0.,1.);
        inn=mix(vec3(.06,.045,.032),goods*(.32+.42*f.y),mix(.55,shelf,kq)*.85); inn*=.5+.8*f.y; inn=mix(inn,lin(vec3(.45,.3,.2)),band(f.y,.0,.24,w.y)*step(.5,fract(r*13.))*.9); cEmis+=inn*(uNight*2.6+.12)*op; }
      c=mix(wall,inn,op);
    } else if(ty==9){ cEmis+=c*1.6; }
    else if(ty==10){ c*=.62+.7*nz.r; c*=.88+.24*nf.b; c=mix(c,c*.55,smoothstep(.6,.8,nz.a)*.6); cRough=mix(.92,.18,uWet*smoothstep(.35,.6,nz.r)); c*=1.-.45*uWet; }
    else if(ty==11){ vec4 q=texture2D(uNoise,vWp.xz*.9); c*=.35+1.3*mix(.5,q.b,near)+.25*(nz.r-.5); }
    else if(ty==13){ float s=(abs(wn.y)>.6?vWp.x:along)*5.; c*=.72+.4*texture2D(uNoise,vec2(s*.2,vWp.y*.06)).g; cRough=.7; }
    else if(ty==14){ c*=.6+.8*nf.g; c*=.8+.4*nz.r; }
    else if(ty==15){ cRough=.32; c*=.94+.12*nz.r; c=mix(c,vec3(.2,.15,.1),(1.-smoothstep(.2,1.1,vMuv.y))*.0); }
    else if(ty==16){ c=lin(sgn); c=sgn; cRough=.55; cEmis+=sgn*uNight*.75; }
    if(ty!=6&&ty!=9&&wn.y>.6) { c*=1.-.25*uWet; cRough=mix(cRough,.3,uWet*.7); }
    diffuseColor.rgb=c;
  }`,
};

const ROAD: Patch = {
  vHead: 'attribute vec4 road; varying vec4 vRoad; varying vec2 vMuv; varying vec3 vWp;',
  vBody: 'vRoad=road; vMuv=uv; vWp=(modelMatrix*vec4(position,1.)).xyz;',
  fHead: 'varying vec4 vRoad; varying vec2 vMuv; varying vec3 vWp;',
  fColor: /* glsl */ `
  {
    vec4 a=texture2D(uNoise,vWp.xz*.021),b=texture2D(uNoise,vWp.xz*.24),g=texture2D(uNoise,vWp.xz*1.7);
    vec3 c=vec3(.062,.062,.064)*(.72+.62*a.r)*(.8+.4*g.b);
    float lanes=vRoad.y,half_=vRoad.x,med=vRoad.z*.5,x=vMuv.x,ax=abs(x),y=vMuv.y,e=vRoad.w; float w=fwidth(x)+.012,wy=fwidth(y)+.02;
    // Repaired patches, cracks and shallow potholes.
    float pt=step(.86,h21(floor(vWp.xz/vec2(5.3,3.7))))*step(.5,b.g); c=mix(c,c*.6,pt*.75);
    float cr=1.-smoothstep(.0,.028,abs(a.g-.5+(b.r-.5)*.09)); c*=1.-.45*cr*(1.-smoothstep(40.,90.,length(vWp-cameraPosition)));
    float hole=smoothstep(.735,.77,b.a)*smoothstep(.5,.62,a.a); c=mix(c,vec3(.12,.075,.05),hole*.8);
    if(lanes>.5){
      float lw=(half_-med-(lanes>2.5?1.6:lanes>1.5?.5:.45))/lanes; float dx=ax-med; float wear=.35+.65*smoothstep(.3,.6,b.r); vec3 white=vec3(.68,.67,.62),yel=vec3(.75,.5,.07);
      // Wheel paths are polished darker, oil runs down lane centres.
      float lp=fract(dx/lw); c*=1.-.14*(band(lp,.18,.34,.06)+band(lp,.66,.82,.06));
      float m=0.,my=0.; float dash=1.-smoothstep(3.-wy,3.+wy,mod(y,9.));
      bool jn=e<10.;
      if(lanes>1.5){ for(float i=1.;i<lanes;i++) m=max(m,band(dx,i*lw-.06,i*lw+.06,w)*(jn?1.:dash)); m=max(m,band(dx,lanes*lw-.02,lanes*lw+.12,w)); my=band(dx,.14,.27,w); }
      else if(half_>2.6){ my=band(ax,-1.,.07,w)*(jn?1.:dash); if(half_>3.6)m=max(m,band(ax,lw-.02,lw+.1,w)); }
      float inside=step(med+.25,ax)*step(ax,half_-.3);
      if(half_>4.){ float z=band(e,1.2,4.2,.03+fwidth(e))*band(fract(x/1.1),.22,.78,fwidth(x)/1.1+.02)*inside; m=max(m,z); m=max(m,band(e,5.4,5.8,.02+fwidth(e))*inside*step(.0,1.)); }
      c=mix(c,white,m*wear); c=mix(c,yel,my*wear);
      // Median reflectors glint at night.
      cEmis+=vec3(1.,.55,.1)*uNight*my*step(mod(y,9.),.2)*2.;
      c=mix(c,vec3(.15,.1,.065),smoothstep(half_-.7,half_,ax)*.55*a.r);
    }
    float pud=smoothstep(.5,.62,a.r+hole*.3)*uWet; c*=1.-.45*uWet; cRough=mix(mix(.94,.5,uWet),.03,pud); 
    diffuseColor.rgb=c;
  }`,
};

const TERRAIN: Patch = {
  vHead: 'attribute vec4 tcol; varying vec4 vCol; varying vec3 vWp;',
  vBody: 'vCol=tcol; vWp=(modelMatrix*vec4(position,1.)).xyz;',
  fHead: 'varying vec4 vCol; varying vec3 vWp;',
  fColor: /* glsl */ `
  {
    vec3 c=lin(vCol.rgb); vec4 a=texture2D(uNoise,vWp.xz*.017),b=texture2D(uNoise,vWp.xz*.13),d=texture2D(uNoise,vWp.xz*.9);
    float near=1.-smoothstep(25.,110.,length(vWp-cameraPosition)); c*=.62+.42*a.r+.36*b.g; c*=mix(1.,.45+1.1*mix(d.g,d.b,.4),near*.8);
    float paddy=smoothstep(.75,1.,vCol.a);
    if(paddy>0.){ vec2 q=vec2(vWp.x+14.*sin(vWp.z/70.),vWp.z+12.*sin(vWp.x/84.)); vec2 p=q/vec2(29.5,24.); vec2 f=abs(fract(p)-.5); float bund=smoothstep(.468,.484,max(f.x,f.y)); float r=h21(floor(p)); float rows=q.x*3.2; float fr=fwidth(rows);
      vec3 crop=mix(vec3(.13,.27,.035),vec3(.34,.33,.06),step(.66,r)*.8); crop=mix(crop,vec3(.1,.13,.09),step(r,.16)); crop*=.75+.5*b.g; crop*=mix(1.,.7+.6*abs(sin(rows*3.1416)),clamp(1.-fr,0.,1.)); c=mix(c,mix(crop,vec3(.2,.16,.07),bund),paddy); if(r<.16)cRough=mix(.9,.15,paddy*(1.-bund)); }
    float wet=uWet*smoothstep(.42,.6,a.r); c*=1.-.3*uWet; cRough=mix(cRough,.25,wet*.6);
    diffuseColor.rgb=c;
  }`,
};

const LEAF_V = 'uniform float uTime,uWind; varying float vH;';
export interface Library { city: THREE.Material; road: THREE.Material; terrain: THREE.Material; leaf: THREE.Material; leafDepth: THREE.MeshDepthMaterial; glow: THREE.MeshBasicMaterial; waterNormal: THREE.Texture; noise: THREE.Texture; leafMap: THREE.Texture; dispose(): void }

export async function createLibrary(simple: boolean): Promise<Library> {
  const noise = shared.uNoise.value ?? noiseTexture(), signs = shared.uSigns.value ?? (await signAtlas());
  shared.uNoise.value = noise; shared.uSigns.value = signs;
  const make = (o: THREE.MeshStandardMaterialParameters = {}): THREE.Material => (simple ? new THREE.MeshLambertMaterial(o as THREE.MeshLambertMaterialParameters) : new THREE.MeshStandardMaterial(o));
  const k = simple ? 'L' : 'S', city = make(), road = make({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), terrain = make();
  patch(city, CITY, `city${k}`); patch(road, ROAD, `road${k}`); patch(terrain, TERRAIN, `terrain${k}`);
  const leafMap = foliageAtlas(), leaf = new THREE.MeshLambertMaterial({ map: leafMap, alphaTest: 0.42, side: THREE.DoubleSide });
  const sway = (s: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uWind: shared.uWind });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${LEAF_V}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vH=position.y;\n#ifdef USE_INSTANCING\n float ph=instanceMatrix[3][0]*.13+instanceMatrix[3][2]*.17; float k=position.y*position.y*.0022*uWind; float fl=length(position.xz)*.05*uWind; transformed.x+=sin(uTime*1.3+ph)*k*1.6+sin(uTime*3.7+ph+position.x)*fl; transformed.y+=sin(uTime*2.9+ph+position.z*1.3)*fl; transformed.z+=cos(uTime*1.1+ph)*k; \n#endif`);
  };
  leaf.onBeforeCompile = (s) => {
    sway(s);
    // Light leaks through leaves; both faces share the outward normal so crowns shade as volumes.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <common>', '#include <common>\nvarying float vH;');
  };
  const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: 0.42 }); leafDepth.onBeforeCompile = sway;
  const glow = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, fog: true });
  const wn = waterNormals();
  return { city, road, terrain, leaf, leafDepth, glow, waterNormal: wn, noise, leafMap, dispose() { for (const m of [city, road, terrain, leaf, leafDepth, glow]) m.dispose(); leafMap.dispose(); glow.map?.dispose(); wn.dispose(); } };
}
