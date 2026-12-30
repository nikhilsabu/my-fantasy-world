import * as THREE from 'three';
import { ROAD_ORDER, ROADS, type RoadSpec } from '../config/roadClasses';
import { loadSurfaces, SURFACE_GLSL } from './surfaces';
import { SURFACES } from './surfaceData';
import { foliageAtlas, glowTexture, noiseTexture, signAtlas, waterNormals } from './textures';

/** Uniforms shared by every world material. */
export const shared = {
  uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.3 }, uNoise: { value: null as THREE.Texture | null }, uSigns: { value: null as THREE.Texture | null }, uAlb: { value: null as THREE.Texture | null }, uSurf: { value: null as THREE.Texture | null }, uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() },
};
type Patch = { vHead: string; vBody: string; fHead: string; fColor: string };

function patch(m: THREE.Material, p: Patch, key: string): void {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${p.vHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.vBody}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uNight,uWet,uTime; uniform vec3 uHor,uZen; uniform sampler2D uNoise,uSigns; float cRough=.9; float cMetal=0.; vec3 cEmis=vec3(0.),cNor=vec3(0.);\nvec3 lin(vec3 c){return c*c*(c*.305306011+.682171111)+c*.012522878;}\nfloat h21(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\nfloat band(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}\n${p.fHead}`)
      .replace('#include <color_fragment>', p.fColor)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(cNor, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cEmis;');
  };
  m.customProgramCacheKey = () => key;
}

const G = (v: number[]) => `float[${v.length}](${v.map((n) => n.toFixed(3)).join(',')})`;
const CITY: Patch = {
  vHead: 'attribute vec4 tint; attribute vec4 surf; varying vec4 vTint; varying vec2 vMuv; varying vec3 vWp; varying vec3 vWn; flat varying vec3 vSurf;',
  vBody: `vTint=tint; vSurf=surf.xyz; vMuv=uv;
#ifdef USE_INSTANCING
 mat4 wm=modelMatrix*instanceMatrix;
#else
 mat4 wm=modelMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
 if(surf.z==1.)vTint.rgb=instanceColor;
#endif
 vWp=(wm*vec4(position,1.)).xyz; vWn=normalize(mat3(wm)*normal);`,
  fHead: `varying vec4 vTint; varying vec2 vMuv; varying vec3 vWp; varying vec3 vWn; flat varying vec3 vSurf;${SURFACE_GLSL}`,
  fColor: /* glsl */ `
  {
    int ty=int(vSurf.x+.5); float seed=vSurf.y;
    vec3 c=lin(vTint.rgb); vec3 wn=normalize(vWn); float hg=vTint.a*25.5;
    vec2 tang=normalize(vec2(-wn.z,wn.x)+1e-4); float along=dot(vWp.xz,tang); bool flatS=abs(wn.y)>.6;
    vec2 pl=flatS?vWp.xz:vec2(along,vWp.y); vec3 T=flatS?vec3(1.,0.,0.):vec3(tang.x,0.,tang.y),B=flatS?vec3(0.,0.,1.):normalize(cross(wn,T)*-1.); if(!flatS&&B.y<0.)B=-B;
    vec4 nz=texture2D(uNoise,pl*.043); vec4 nf=texture2D(uNoise,pl*.31);
    vec2 fw=fwidth(vMuv); float aa=max(fw.x,fw.y); vec3 eye=vWp-cameraPosition; float dist=length(eye); vec3 V=eye/max(dist,.01); float near=1.-smoothstep(45.,120.,dist),fine=1.-smoothstep(14.,42.,dist);
    vec3 sgn=texture2D(uSigns,ty==16?vMuv:vec2(.5)).rgb;
    // View direction on the wall: x along the texture, y up, z into the building.
    vec3 vd=vec3(-dot(V.xz,tang),V.y,max(.12,-dot(V,wn)));
    bool wall=ty==0||ty==1||ty==17||ty==22;
    if(wall){
      // Paint over plaster. Older and damper walls show photographed mould and bare plaster through it.
      float st=texture2D(uNoise,vec2(along*.09,vWp.y*.012)).g,k=ty==22?1.6:1.; bool built=(hg<25.4||ty!=0)&&abs(wn.y)<.5; c*=.94+.12*nz.r;
      if(near>.01){
        if(ty!=1)detail(c,L_plaster,pl,T,B,.55*near,.85,0.);
        if(built){ float age=fract(seed*.137),damp=smoothstep(.62-.16*age,.92-.1*age,texture2D(uNoise,vec2(along*.11,vWp.y*.05+seed)).g*.62+nz.a*.38)*(.35+.65*age)*k*near; if(damp>.02){ vec3 m=texture(uAlb,vec3(vec2(along,-vWp.y)*REP[L_mossy],float(L_mossy))).rgb; c=mix(c,mix(c*lum(m)/lum(MEAN[L_mossy]),m,.45),min(.8,damp)); }
          if(ty==0&&age>.55){ float pl_=lum(texture(uAlb,vec3(vec2(along,-vWp.y)*REP[L_painted],float(L_painted))).rgb)/lum(MEAN[L_painted]); c=mix(c,c*clamp(pl_,.45,1.5),(age-.55)*near); } }
      }
      if(built){ c*=mix(1.,.76+.46*st,.5*k); float run=smoothstep(.55,.82,texture2D(uNoise,vec2(along*.35,vWp.y*.022+seed)).g)*.5*k; c=mix(c,c*vec3(.5,.51,.45),min(.75,run)); }
      if(ty==17){float s=fract(along*2.4);float w=fwidth(along*2.4);c*=mix(1.,.66+.34*smoothstep(.0,.0+w+.12,abs(s-.5)),clamp(1.4-w*1.6,0.,1.));}
    }
    if(ty==1){
      vec2 f=fract(vMuv),id=floor(vMuv); vec2 w=max(fw,vec2(.004)); float r=h21(id+seed*3.7),kind=mod(seed,3.); vec2 lo=kind<1.?vec2(.24,.3):kind<2.?vec2(.2,.28):vec2(.29,.27),hi=kind<1.?vec2(.76,.76):kind<2.?vec2(.8,.74):vec2(.71,.78);
      float open=band(f.x,lo.x,hi.x,w.x)*band(f.y,lo.y,hi.y,w.y); float frame=band(f.x,lo.x-.035,hi.x+.035,w.x)*band(f.y,lo.y-.04,hi.y+.03,w.y); float shade=band(f.x,lo.x-.1,hi.x+.1,w.x)*band(f.y,hi.y+.045,hi.y+.085,w.y);
      float keep=clamp(1.25-aa*1.15,0.,1.); vec3 wc=c; if(near>.01)detail(wc,L_plaster,pl,T,B,.6*(1.-open)*near,.85,0.); if(open>.5)cNor=vec3(0.);
      // The pane sits back in the wall, so the jambs show when seen at an angle.
      vec2 off=vd.xy/vd.z*vec2(.05,.045); vec2 g=f+off*near; float pane=band(g.x,lo.x,hi.x,w.x)*band(g.y,lo.y,hi.y,w.y);
      float mid=(lo.x+hi.x)*.5; float mull=1.-band(g.x,mid-.012,mid+.012,w.x)*.95; mull*=1.-band(g.y,mix(lo.y,hi.y,.7)-.008,mix(lo.y,hi.y,.7)+.008,w.y)*.9; float edge=band(g.x,lo.x+.016,hi.x-.016,w.x)*band(g.y,lo.y+.018,hi.y-.018,w.y);
      vec3 joinery=seed<90.?lin(vec3(.36,.22,.13)):seed<170.?vec3(.62,.6,.55):lin(vec3(.2,.24,.27));
      // Curtains, a dark room, or a window half open.
      vec3 gl=vec3(.016,.021,.024)+vec3(.05,.066,.078)*smoothstep(lo.y,hi.y,g.y)*.7; float cur=step(.55,r)*step(abs(g.x-mid),(hi.x-lo.x)*(.18+.4*fract(r*17.)))*0.+step(.55,r)*step((hi.x-lo.x)*.16*fract(r*31.)*2.,abs(g.x-mid)); vec3 cl=lin(vec3(.75+.2*fract(r*7.),.66+.25*fract(r*13.),.55+.3*fract(r*23.))); gl=mix(gl,cl*(.16+.1*sin(g.x*160.)*clamp(1.-w.x*50.,0.,1.)),cur*.8);
      float bars=step(110.,seed)*(1.-band(fract(g.y*26.),.16,.84,.05+w.y*26.))*clamp(1.4-w.y*40.,0.,1.); gl=mix(gl,joinery*.45,bars*.85);
      vec3 rev=wc*.42; c=wc; c=mix(c,wc*1.1+.03,shade*.7); c=mix(c,joinery*.6,frame*(1.-open)*.8); vec3 inside=mix(rev,mix(joinery*.7,gl,edge*mull),pane); c=mix(c,inside,open);
      c*=1.-.35*band(f.x,lo.x-.04,hi.x+.08,w.x)*band(f.y,hi.y-.04,hi.y+.045,w.y)*(1.-shade); c*=1.-.24*band(f.x,lo.x,hi.x,w.x*3.)*(1.-smoothstep(0.,.2,lo.y-f.y))*step(f.y,lo.y);
      c=mix(mix(wc,gl,.2),c,keep); cRough=mix(cRough,.12,open*pane*edge*keep);
      float lit=step(r,.42)*uNight; vec3 lc=mix(vec3(1.,.72,.38),vec3(.86,.92,1.),step(.3,r)); cEmis+=lc*lit*mix(.16,open*pane*edge*mull*(.5+.5*f.y),keep)*.85;
    } else if(ty==2){
      vec2 f=fract(vMuv),id=floor(vMuv); vec2 w=max(fw,vec2(.004)); float r=h21(id+seed*1.3); float keep=clamp(1.25-aa*1.1,0.,1.);
      float fr=1.-band(f.x,.04,.96,w.x)*band(f.y,.04,.96,w.y); float sp=band(f.y,.0,.2,w.y); float fres=pow(1.-clamp(-dot(V,wn),0.,1.),3.);
      // Sky and skyline mirrored in the glass, a little different in every pane.
      vec3 R=reflect(V,wn+vec3(r-.5,h21(id*2.3+seed)-.5,fract(r*9.)-.5)*.035); float hz=smoothstep(-.06,.32,R.y),sk=smoothstep(.0,.03,R.y-.03-.1*texture2D(uNoise,vec2(atan(R.z,R.x)*.45,.3)).g); vec3 mir=mix(vec3(.035,.045,.05),mix(vec3(.5,.56,.6),vec3(.14,.26,.42),hz),sk)*(1.-.93*uNight);
      vec2 g=f+vd.xy/vd.z*vec2(.1,.1)*near; float blind=step(.7,r)*step(1.-fract(r*7.)*.8,g.y); vec3 room=mix(vec3(.02,.024,.026)*(.6+r),vec3(.2,.2,.19)*(.8+.2*sin(g.y*140.)*clamp(1.-w.y*40.,0.,1.)),blind); room=mix(room,vec3(.09,.085,.075),band(g.y,.86,.97,w.y)*.7);
      vec3 gl=mix(room+c*.16,mir*(.35+c*1.3),mix(.4,.92,fres)); gl=mix(gl,c*.38+mir*.12,sp*keep*.8);
      vec3 al=vec3(.3,.32,.33); if(fine>.01&&fr>.01)al*=mix(1.,lum(texture(uAlb,vec3(pl.yx*REP[L_aluminium],float(L_aluminium))).rgb)/lum(MEAN[L_aluminium]),fine); c=mix(gl,al,fr*keep*.85); cRough=.1+.3*fr*keep; cMetal=.0; c*=1.-.12*step(.92,r);
      float lit=step(h21(vec2(floor(id.x*.34),id.y)+seed),.5)*uNight; cEmis+=vec3(1.,.86,.62)*lit*(1.-fr*keep)*(1.-sp)*(.3+.3*step(.8,f.y)); cEmis+=mir*.1*(1.-uNight)*(1.-fr*keep);
    } else if(ty==3){
      float sl=max(.25,length(wn.xz)); vec3 up=normalize(vec3(-wn.x*wn.y,1.-wn.y*wn.y,-wn.z*wn.y)+1e-4);
      detail(c,L_tile,vec2(along,vWp.y/sl),T,up,1.1,1.1,.42); c*=.7+.6*nz.r; float moss=smoothstep(.45,.9,nz.a*.5+nf.g*.3+(1.-cH)*.28); c=mix(c,vec3(.045,.05,.026),moss*.55); cRough=max(cRough,.7);
    } else if(ty==12){
      float sl=max(.25,length(wn.xz)); float row=vWp.y/sl*5.,col=along*9.; float w=fwidth(row)+fwidth(col); float k=clamp(1.3-w*1.2,0.,1.); float a=fract(row),v=h21(vec2(floor(row),floor(col+.5*floor(row)))); c*=mix(.8,(.55+.45*smoothstep(0.,.35,a))*(.78+.44*v),k)*(.72+.56*nz.r); cRough=.92;
    } else if(ty==4){
      if(near>.01)detail(c,L_corrugated,pl,T,B,1.2*near,1.,0.); float old=smoothstep(.5,.86,nz.a*.6+nf.g*.4); if(old>.02)c=mix(c,texture(uAlb,vec3(pl*REP[L_rust],float(L_rust))).rgb*1.1,old*.6); cRough=mix(.42,.8,old); cMetal=.45*(1.-old);
    } else if(ty==5){ float fres=pow(1.-clamp(-dot(V,wn),0.,1.),3.); vec3 R=reflect(V,wn); cRough=.06; c=c*(.7+.3*nz.r)+mix(vec3(.02),vec3(.34,.4,.45),smoothstep(-.1,.4,R.y))*(.16+.7*fres)*(1.-.92*uNight); }
    else if(ty==6){ cEmis+=c*(uNight*4.+.02); }
    else if(ty==7){
      // Interlocking concrete blocks with sand, moss and grime in the joints, and a few fallen leaves.
      detail(c,L_paver,pl,T,B,.95,1.,.35); c*=.8+.42*nz.r; float j=1.-smoothstep(.1,.45,cH); c=mix(c,vec3(.055,.06,.025),j*smoothstep(.42,.7,nz.a)*.7); c=mix(c,vec3(.17,.11,.07),smoothstep(.5,.8,nf.g*.6+nz.b*.4)*(.25+.3*j)); c*=1.-.35*uWet; cRough=mix(max(cRough,.7),.25,uWet);
      if(flatS&&fine>.01)litter(c,vWp.xz,T,B,.015+.24*smoothstep(.5,.8,nz.a),fine);
    } else if(ty==30){
      vec2 g=vWp.xz*1.1,f=fract(g),w=fwidth(g); float ln=1.-band(f.x,.03,.97,w.x+.01)*band(f.y,.03,.97,w.y+.01),k=clamp(1.2-max(w.x,w.y)*1.3,0.,1.); c*=mix(1.,.93+.12*h21(floor(g)),k); c*=1.-.4*ln*k; c*=.9+.2*nf.g; cRough=.2+.25*nf.g;
    } else if(ty==8){
      vec2 f=vec2(fract(vMuv.x),vMuv.y),id=vec2(floor(vMuv.x),seed); vec2 w=max(fw,vec2(.004)); float r=h21(id*1.7+.3); vec3 wallC=c*(.85+.3*nz.r); int fk=int(vSurf.z+.5);
      float op=band(f.x,.05,.95,w.x)*band(f.y,.02,.74,w.y); vec3 inn; bool shut=fk==2||(fk!=1&&r<.1);
      if(shut){ float s=f.y*30.; float ws=fwidth(s); float q=clamp(1.-ws,0.,1.); inn=mix(lin(vec3(.36+.24*fract(r*37.),.42,.44)),lin(vec3(.24,.4,.5)),fract(r*91.)); detail(inn,L_shutter,pl,T,B,near,1.,.12); inn*=mix(1.,.88+.12*abs(sin(s*3.1416)),q); inn=mix(inn,inn*.4,band(f.y,.0,.035,w.y)); inn=mix(inn,vec3(.2,.09,.045),smoothstep(.6,.9,nz.a)*.5); cRough=.5; }
      else {
        // A real room behind the opening: the ray is followed to the side walls, shelves, floor or ceiling.
        vec3 o=vec3(f.x*3.6,f.y*3.8,0.),d=vec3(vd.xy,vd.z); float D=fk==1?5.:3.6; float tx=((d.x>0.?3.5:.1)-o.x)/(abs(d.x)<1e-3?1e-3:d.x),tY=((d.y>0.?3.1:.06)-o.y)/(abs(d.y)<1e-3?1e-3:d.y),tz=D/d.z,t=min(tz,min(tx,tY)); vec3 h=o+d*t; float aoc=1.-.55*smoothstep(0.,D,h.z);
        vec3 wc2=mix(lin(vec3(.93,.9,.8)),lin(vec3(.6,.78,.8)),step(.5,fract(r*5.))); if(t==tY){ inn=d.y>0.?vec3(.55):lin(vec3(.62,.55,.47))*(.75+.25*step(.5,fract(floor(h.x*2.)*.5+floor(h.z*2.)*.5))); }
        else { vec2 q=t==tz?vec2(h.x*2.6,h.y*2.7):vec2(h.z*2.6,h.y*2.7); if(fk==3&&t!=tz)q*=.0; vec2 qi=floor(q),qf=fract(q); float g=h21(qi+seed+floor(r*50.)),g2=h21(vec2(floor(q.x*3.),qi.y)+seed); vec3 goods=lin(clamp(vec3(.3+.65*h21(qi*1.3+1.),.26+.6*h21(qi*1.7+2.),.2+.55*h21(qi+3.)),0.,1.))*(.75+.5*g2); float kq=clamp(1.2-max(fwidth(q).x,fwidth(q).y)*1.1,0.,1.); float item=step(.14,qf.y)*step(qf.y,.5+.42*g2)*step(.07,qf.x)*step(.12,g); inn=mix(wc2*.42,mix(wc2*.3,goods,mix(.55,item,kq)),step(h.y,2.5)*step(fk==3?9.:.1,h.y)); inn=mix(inn,lin(vec3(.4,.27,.17)),step(qf.y,.1)*kq*step(h.y,2.6)*step(float(fk),2.5)); }
        inn*=aoc; // Counter, or tables in a tea shop.
        float zc=(.7)/d.z; vec3 hc=o+d*zc; if(fk!=1&&zc<t&&hc.y<.95&&hc.y>.0&&hc.x>.2&&hc.x<3.4&&(fk==0||fract(hc.x*.62)>.3)){ vec2 q=vec2(hc.x*3.,hc.y); vec3 gd=lin(vec3(.4+.55*h21(vec2(floor(q.x),r)),.3+.5*h21(vec2(floor(q.x)+3.,r)),.2)); inn=fk==0?mix(lin(vec3(.45,.3,.18)),gd,step(.42,hc.y)*step(.1,fract(q.x))):lin(vec3(.5,.33,.2))*step(.55,hc.y)+inn*step(hc.y,.55)*.6; }
        float day=.34+.3*(1.-smoothstep(0.,3.,h.z)); inn*=mix(day,1.,uNight*.2); float lampR=exp(-2.2*length(h-vec3(1.8,3.1,1.8))); cEmis+=(inn*(uNight*2.4+.22)+vec3(1.,.93,.78)*lampR*(.35+uNight))*op; cRough=.8;
        if(fk==1){ float fres=pow(1.-clamp(-dot(V,wn),0.,1.),4.); vec3 R=reflect(V,wn); inn=mix(inn,mix(vec3(.05,.06,.06),vec3(.5,.56,.6),smoothstep(.02,.25,R.y))*(1.-.9*uNight),.07+.6*fres); float mu=1.-band(fract(f.x*2.),.02,.98,w.x*2.)*band(f.y,.03,.72,w.y); inn=mix(inn,vec3(.32,.33,.34),mu*.9); cRough=.08; }
      }
      c=mix(wallC,inn,op); if(op<.5&&near>.01)detail(c,L_plaster,pl,T,B,.5*near,.8,0.);
    } else if(ty==9){ cEmis+=c*1.6; }
    else if(ty==10){ spread(c,L_asphalt,pl,T,B,.7,1.,.12,nz.r); c*=.66+.62*nz.r; c=mix(c,c*.6,smoothstep(.62,.9,nz.a)*.5); cRough=mix(max(cRough,.8),.18,uWet*smoothstep(.35,.6,nz.r)); c*=1.-.45*uWet; }
    else if(ty==11){ vec4 q=texture2D(uNoise,vWp.xz*.9); c*=.45+1.1*mix(.5,q.b,near); detail(c,L_mud,pl*1.4,T,B,1.6,1.1,0.); }
    else if(ty==13){ detail(c,L_wood,flatS?vWp.zx:vec2(vWp.y,along),B,T,.8,1.05,.2); cRough=clamp(cRough,.45,.85); }
    else if(ty==14){ c*=.6+.8*nf.g; c*=.8+.4*nz.r; }
    else if(ty==15){ float fres=pow(1.-clamp(-dot(V,wn),0.,1.),4.); cRough=.28; c*=.92+.12*nz.r; c+=vec3(.3,.34,.37)*fres*(1.-.9*uNight)*step(0.,wn.y+.3); c=mix(c,vec3(.12,.085,.055),(1.-smoothstep(.15,.7,hg))*.55); }
    else if(ty==16){ c=sgn; cRough=.55; cEmis+=sgn*uNight*.75; c*=.93+.1*nz.r; }
    else if(ty==18){ detail(c,L_brick,pl,T,B,1.1,1.,.5); c*=.8+.36*nz.r; }
    else if(ty==19||ty==21){
      spread(c,L_concrete,pl,T,B,.9,1.1,.1,flatS?nz.r:0.); c*=.84+.3*nz.r;
      if(ty==21){ vec2 q=flatS?vec2(0.,vMuv.y/.92):vMuv/vec2(2.,1.5); vec2 f=fract(q),w=fwidth(q)+.012; float ln=max(flatS?0.:1.-band(f.x,.012,.988,w.x),1.-band(f.y,flatS?.03:.014,flatS?.97:.986,w.y)); float k=clamp(1.2-max(w.x,w.y)*1.6,0.,1.); c*=1.-.6*ln*k; c*=mix(1.,.86+.24*h21(floor(q)+seed),k); }
      // Rain runs down from every edge and leaves black mould behind.
      if(!flatS){ float st=texture2D(uNoise,vec2(along*.16,vWp.y*.014)).g; c*=.72+.5*st; float run=smoothstep(.42,.75,texture2D(uNoise,vec2(along*.12,vWp.y*.03+3.)).g*.6+nz.a*.4); if(run>.02){ vec4 m=texture(uAlb,vec3(vec2(along,-vWp.y*.45)*REP[L_leak],float(L_leak))); c=mix(c,c*vec3(.36,.37,.32)+m.rgb*.2,run*m.a*.85); } }
      cRough=max(cRough,.72);
    }
    else if(ty==20){ spread(c,L_soil,pl,T,B,1.2,1.,.35,nz.r); c*=.76+.45*nz.r; c=mix(c,vec3(.09,.11,.03),smoothstep(.52,.74,nz.a)*.5); c*=1.-.3*uWet; cRough=mix(.95,.4,uWet); }
    else if(ty==23){ detail(c,L_stone,pl,T,B,1.1,1.,.12); c*=.78+.4*nz.r; c=mix(c,vec3(.05,.06,.03),smoothstep(.6,.85,nz.a)*.4); cRough=mix(cRough,.3,uWet*.7); }
    else if(ty==24){ detail(c,L_rust,pl,T,B,1.,1.,.55); cMetal=.25*step(cRough,.6); cRough=max(cRough,.5); }
    else if(ty==25){
      // Kerb paint: chipped along the top edge, scuffed by tyres, grey concrete below.
      float s=(flatS?length(vMuv):vMuv.x)*.5; float w=fwidth(s)+.01; vec3 kc=mix(vec3(.035),vec3(.58,.56,.5),band(fract(s),.0,.5,w)); kc=mix(kc,vec3(.29),smoothstep(.5,1.,w)); vec3 bare=vec3(.21,.2,.18); detail(bare,L_concrete,pl*1.7,T,B,1.,1.,0.);
      float chip=smoothstep(.56,.74,nf.g*.55+nf.b*.25+(1.-cH)*.3+nz.a*.12); c=mix(kc,bare,chip*.85); c*=.72+.4*nf.r; c=mix(c,vec3(.15,.1,.065),(flatS?.12:.42)*smoothstep(.35,.7,nf.r));
    }
    else if(ty==26){ float s=(along+vWp.y)*1.5; float w=fwidth(s)+.01; c=mix(vec3(.6,.4,.04),vec3(.03),band(fract(s),.0,.5,w)); vec3 bare=vec3(.2,.19,.17); detail(bare,L_concrete,pl,T,B,.8,1.,0.); c=mix(c,bare,smoothstep(.46,.7,nf.g*.7+nf.b*.3)*.8); }
    else if(ty==27){ float ph=mod(uTime+seed-22.*floor(vSurf.z/3.),44.); float asp=ph<18.?2.:ph<21.?1.:0.; float on=step(abs(mod(vSurf.z,3.)-asp),.5); c*=.1+.5*on; cEmis+=lin(vTint.rgb)*on*(1.4+1.6*uNight); }
    else if(ty==28){ detail(c,L_laterite,pl,T,B,1.2,1.15,.06); c*=.76+.44*nz.r; c=mix(c,vec3(.045,.06,.022),smoothstep(.44,.9,nz.a*.55+nf.g*.45)*.45); cRough=.94; }
    else if(ty==29){ spread(c,L_grass,pl,T,B,1.3,1.1,.5,nz.r); c*=.66+.6*nz.r; float bare=smoothstep(.56,.82,nz.a*.7+nf.g*.3); if(bare>.02)c=mix(c,texture(uAlb,vec3(vWp.xz*REP[L_verge],float(L_verge))).rgb*.7,bare*.75); cRough=.96; }
    // Where things meet the ground: contact shade, monsoon splash and moss in damp corners.
    if(hg<24.&&!flatS&&ty!=6&&ty!=9&&ty!=16&&ty!=27&&ty!=15){ float n=texture2D(uNoise,vec2(along*.4,seed)).g; c*=mix(.62,1.,smoothstep(-.05,.42,hg)); if(wall||ty==8&&vMuv.y<.02||ty==18||ty==19||ty==21){ c=mix(c,vec3(.16,.08,.045),(1.-smoothstep(.05,.35+.6*n,hg))*.5); c=mix(c,vec3(.05,.065,.025),(1.-smoothstep(.0,.9,hg))*smoothstep(.5,.7,nz.a)*.5); } }
    if(ty!=6&&ty!=9&&wn.y>.6) { c*=1.-.25*uWet; cRough=mix(cRough,.3,uWet*.7); }
    diffuseColor.rgb=c;
  }`,
};

const R = (f: (r: RoadSpec) => number) => G(ROAD_ORDER.map((k) => f(ROADS[k])));
const ROAD: Patch = {
  vHead: 'attribute vec4 road; flat varying vec4 vRoad; varying vec2 vMuv; varying vec3 vWp;',
  vBody: 'vRoad=road; vMuv=uv; vWp=(modelMatrix*vec4(position,1.)).xyz;',
  fHead: `flat varying vec4 vRoad; varying vec2 vMuv; varying vec3 vWp;${SURFACE_GLSL}
const float LN[6]=${R((r) => r.lanes)}; const float LW[6]=${R((r) => r.lane)}; const float MD[6]=${R((r) => r.median / 2)}; const float DR[6]=${R((r) => (r.drain === 'covered' ? 1 : 0))};
/** Lane arrow pointing to +v, with a head for each way out. */
float arrow(vec2 p,bool lf,bool st,bool rt,float w){ float m=band(p.x,-.075,.075,w)*band(p.y,-1.9,st?.9:-.4,w); if(st)m=max(m,step(.9,p.y)*step(p.y,1.9)*(1.-smoothstep((1.9-p.y)*.42-w,(1.9-p.y)*.42+w,abs(p.x))));
  for(float h=-1.;h<1.5;h+=2.){ if(h<0.?!lf:!rt)continue; vec2 q=vec2(p.x*h,p.y); m=max(m,band(q.x,.0,.5,w)*band(q.y,-.62,-.4,w)); m=max(m,step(.5,q.x)*step(q.x,1.05)*(1.-smoothstep((1.05-q.x)*.62-w,(1.05-q.x)*.62+w,abs(q.y+.51)))); } return m; }`,
  fColor: /* glsl */ `
  {
    vec4 a=texture2D(uNoise,vWp.xz*.021),b=texture2D(uNoise,vWp.xz*.24); float dist=length(vWp-cameraPosition),near=1.-smoothstep(45.,120.,dist),fine=1.-smoothstep(16.,50.,dist); vec3 X=vec3(1.,0.,0.),Z=vec3(0.,0.,1.);
    float half_=vRoad.x,x=vMuv.x,ax=abs(x),y=vMuv.y,L=vRoad.z; float w=fwidth(x)*.7+.008,wy=fwidth(y)*.7+.012; int code=int(floor(vRoad.y+.5)); bool lane=code>=0; int k=lane?code%8:0,fl=lane?code/8:0; float quiet=lane&&k>2?1.:0.;
    vec2 rp=lane?vec2(x,y):vWp.xz;
    // Sun-bleached asphalt: large pale and dark areas, stone and tar from the photograph.
    vec3 c=mix(vec3(.118,.113,.106),vec3(.178,.17,.158),smoothstep(.3,.7,a.r))*(.88+.24*b.r);
    if(near>.01)spread(c,L_asphalt,vWp.xz,X,Z,.95*near,1.15*near,.12*near,a.g); float hgt=cH; cRough=max(.78,cRough);
    // Crazed areas where the surface has tired, worse on quiet roads.
    float tired=smoothstep(.56-.07*quiet,.74,a.a*.62+b.g*.38)*near; if(tired>.02){ vec3 u=vec3(vWp.xz*REP[L_crazed],float(L_crazed)); vec3 m=texture(uAlb,u).rgb; c*=mix(1.,clamp(pow(lum(m)/lum(MEAN[L_crazed]),1.5),.3,1.2),tired); }
    // Repairs: rectangles of newer, darker asphalt with a sealed edge.
    vec2 pc=vec2(3.1,6.7),pi=floor(rp/pc),pf=fract(rp/pc); float pr=h21(pi+3.); vec2 ps=vec2(.12+.2*fract(pr*31.),.1+.28*fract(pr*57.)),pj=(vec2(b.g,b.r)-.5)*vec2(.035,.018); float has=step(.84,pr); pf+=pj; float pt=has*band(pf.x,ps.x,.92-ps.x*.4,.012)*band(pf.y,ps.y,.95-ps.y*.6,.008),pe=has*band(pf.x,ps.x-.02,.94-ps.x*.4,.012)*band(pf.y,ps.y-.01,.96-ps.y*.6,.008);
    c=mix(c,vec3(.018),(pe-pt)*.8*near); c=mix(c,c*.58,pt*.85);
    float dry=1.-uWet,low=0.,gone=0.;
    if(lane){
      float lanes=LN[k],lw=LW[k],med=MD[k],dx=ax-med; vec3 white=vec3(.58,.57,.53),yel=vec3(.62,.38,.045);
      // Paint wears off the raised stones first, and under the wheels before anywhere else.
      float lp=fract(dx/lw),wp=band(lp,.17,.33,.07)+band(lp,.67,.83,.07);
      float wear=smoothstep(.2,.52,b.r*.62+a.g*.3+(1.-hgt)*.24*fine-.1*wp); wear*=.72+.28*smoothstep(.3,.6,b.g);
      // Wheel paths are polished and darker, oil runs down lane centres, braking marks build up before stop lines.
      c*=1.-.17*wp*(.5+a.r); c*=1.-.3*band(lp,.4,.6,.09)*smoothstep(.45,.75,b.g); cRough-=.12*wp;
      float da=y,db=L-y,da2=mod(float(fl),2.)>.5?da:99.,db2=mod(floor(float(fl)/2.),2.)>.5?db:99.; float d=min(da2,db2); bool A=da2<db2; bool appr=A?x>0.:x<0.; bool zeb=(fl&(A?4:8))!=0,sig=(fl&(A?16:32))!=0; int turns=int(vRoad.w+.5); turns=A?turns&7:turns/8;
      if(appr&&d<30.)c*=1.-.24*wp*smoothstep(30.,6.,d);
      float sk=step(.9,h21(vec2(floor(y/23.),floor(dx/lw)*3.+7.)))*band(lp,.2,.27,.02)+step(.93,h21(vec2(floor(y/19.),floor(dx/lw)+3.)))*band(lp,.72,.79,.02); c*=1.-.55*sk*smoothstep(0.,.3,fract(y/23.))*(1.-smoothstep(.5,1.,fract(y/23.)))*near;
      // Oil drips, round and dark, where vehicles stand.
      { vec2 oc=vec2(lw*.5,1.7),oi=floor(vec2(dx,y)/oc),of=(fract(vec2(dx,y)/oc)-.5)*oc; float r=h21(oi+11.); float o=step(appr&&d<24.?.55:.9,r)*(1.-smoothstep(.08,.16+.34*fract(r*17.),length(of-vec2(fract(r*7.)-.5,fract(r*13.)-.5)*.5)+(b.b-.5)*.3)); c*=1.-.6*o*near; cRough-=.35*o*near; }
      float m=0.,my=0.; bool jn=d<(sig?26.:11.); float per=k==0?9.:k==1?6.:7.5,on=per/3.; float dash=band(mod(y,per),.0,on,wy);
      float open=step(zeb?5.7:1.8,d);
      if(lanes>1.5){ for(float i=1.;i<lanes-.5;i++)m=max(m,band(dx,i*lw-.055,i*lw+.055,w)*(jn&&appr?1.:dash)*open); m=max(m,band(dx,lanes*lw-.02,lanes*lw+.12,w)*open); my=band(dx,.16,.29,w)*open; }
      else if(k<4){ m=max(m,band(ax,-1.,.06,w)*(jn?1.:dash)*open); m=max(m,band(ax,lw-.02,lw+.09,w)*open*(k==2?.8:1.)); }
      else if(k==4)m=max(m,band(ax,-1.,.045,w)*band(mod(y,6.),.0,1.5,wy)*open*.85);
      float in_=step(med+.3,ax)*step(ax,half_-.25);
      if(zeb){ m=max(m,band(d,1.3,4.3,wy)*band(fract(x/1.),.22,.76,fwidth(x)+.01)*in_*(1.-.3*wp)); }
      if(appr&&d<90.&&k<5){ float s0=zeb?5.2:1.1; m=max(m,band(d,s0,s0+(k==1?.32:.24),wy)*in_*(k==4?.7:1.)); }
      // Arrows show only the turns that the lane really leads to. turns: 1 left, 2 straight, 4 right.
      if(appr&&d<30.&&turns!=0&&(k==1||k==3)&&L>44.){ float li=floor(dx/lw); vec2 q=vec2((dx-(li+.5)*lw),-(d-(sig?16.:13.))); if(li<lanes&&abs(q.y)<2.4){ int t=turns; if(lanes>1.5)t&=li<.5?6:3; vec2 qq=vec2(-q.x,q.y); m=max(m,arrow(qq,(t&1)!=0,(t&2)!=0,(t&4)!=0,w*1.6)); } }
      m*=1.-pt*.0; c=mix(c,white,clamp(m,0.,1.)*wear*.94); c=mix(c,yel,my*wear*.94); cRough=mix(cRough,.62,max(m,my)*wear);
      // Raised reflective studs on lane lines, bright in headlights and street light.
      if(k<4){ float sy=abs(mod(y+per*.33,per*(k==0?1.:2.))-per*.5); float sx=lanes>1.5?min(abs(dx-lw),abs(dx-.42)):ax; if(k==0)sx=min(sx,abs(dx-2.*lw)); float st=(1.-smoothstep(.05,.05+w,sx))*(1.-smoothstep(.05,.05+wy,sy))*open; vec3 sc=dx<.6&&lanes>1.5?vec3(1.,.55,.08):vec3(.9,.92,.85); c=mix(c,sc*.7,st); cEmis+=sc*st*uNight*1.3; }
      // Potholes in the wheel paths of tired roads.
      if(near>.05){ vec2 hc=vec2(lw,17.),hi=floor(vec2(dx,y)/hc),q=vec2(dx,y)-(hi+vec2(.25,.5))*hc; float r=h21(hi+vec2(float(k)*7.,5.)+floor(L)); if(r>.93-.05*quiet&&dx>0.&&open>.5){ q-=vec2(0.,(fract(r*37.)-.5)*9.); float z=.9+.7*fract(r*71.); vec2 u=q/z+.5; if(all(greaterThan(u,vec2(.02)))&&all(lessThan(u,vec2(.98)))){ vec3 hcol=c; float o=decal(hcol,L_pothole,u,X,Z,1.4,near); float dp=o*smoothstep(.45,.1,length(q/z)); c=mix(c,hcol*.8,o*.8); c=mix(c,vec3(.12,.075,.05),dp*.6); low=max(low,dp); } } }
      // Manhole covers in the lane, and gratings by the kerb over the drain.
      if(k!=0&&near>.05){ float mx=(k<4?.52:.4)*lw*(h21(vec2(floor(y/43.),2.))<.5?1.:-1.)+(lanes>1.5?sign(x)*med:0.); vec2 q=vec2(x-mx,mod(y,43.)-21.); if(max(abs(q.x),abs(q.y))<.4){ c*=1.-.35*smoothstep(.4,.3,length(q)); float o=decal(c,L_manhole,q/.8+.5,X,Z,1.2,near); c=mix(c,vec3(lum(c))*vec3(.52,.47,.42),o*.75); cRough=mix(cRough,.5,o); gone=max(gone,o); } }
      if(DR[k]>.5&&near>.05){ float gy=mod(y,18.)-9.,gx=half_-ax-.4; if(abs(gx)<.36&&abs(gy)<.36){ float o=decal(c,L_grate,vec2(gx,gy)/.72+.5,X,Z,1.2,near); c=mix(c,c*vec3(.62,.6,.56),o); gone=max(gone,o); } c*=1.-.35*band(gy,-1.4,1.4,.5)*smoothstep(.95,.1,gx+.4)*b.g; }
      // Dust and fallen leaves gather along the edges, where no tyres sweep them away.
      float ed=smoothstep(k>3?1.1:.95,.05,half_-ax),dust=ed*smoothstep(.25,.7,a.r*.5+b.r*.5+ed*.25)*(1.-.5*hgt)*(k>3?1.15:.95); vec3 dc=mix(vec3(.24,.165,.11),texture(uAlb,vec3(vWp.xz*REP[L_mud],float(L_mud))).rgb*1.5,fine); c=mix(c,dc,clamp(dust,0.,.85)*(1.-gone)); cRough=mix(cRough,.95,dust);
      float lf=smoothstep(.42,.7,texture2D(uNoise,vWp.xz*.05).a*.75+b.g*.25)*smoothstep(1.5,.1,half_-ax)+.012; if(fine>.01)litter(c,vWp.xz,X,Z,lf*.7,fine*(1.-gone));
      low=max(low,smoothstep(.55,.7,a.g*.5+b.r*.3+ed*.24)*ed);
    }
    // Water: a few puddles left in the dips on a dry day, joined sheets in the rain.
    float dip=a.r*.62+b.r*.22+(1.-hgt)*.1*fine+low*.34; float pud=smoothstep(mix(.86,.5,uWet),mix(.9,.6,uWet),dip)*(1.-gone),damp=max(uWet,smoothstep(mix(.8,.3,uWet),mix(.87,.5,uWet),dip)); c*=1.-.5*damp; cNor*=1.-pud; cRough=mix(mix(cRough,.5,uWet),.04,pud); c=mix(c,vec3(.035,.032,.027),pud*.7);
#ifdef SIMPLE
    { vec3 V=normalize(vWp-cameraPosition),R=reflect(V,vec3(0.,1.,0.)); float fr=.03+.97*pow(1.-max(-V.y,0.),5.); cEmis+=mix(uHor,uZen,1.-pow(1.-R.y,3.))*fr*(pud+.25*uWet)*.8; c*=1.-fr*pud; }
#endif
    diffuseColor.rgb=c;
  }`,
};

const TERRAIN: Patch = {
  vHead: 'attribute vec4 tcol; varying vec4 vCol; varying vec3 vWp;',
  vBody: 'vCol=tcol; vWp=(modelMatrix*vec4(position,1.)).xyz;',
  fHead: `varying vec4 vCol; varying vec3 vWp;${SURFACE_GLSL}`,
  fColor: /* glsl */ `
  {
    vec3 c=lin(vCol.rgb); vec4 a=texture2D(uNoise,vWp.xz*.017),b=texture2D(uNoise,vWp.xz*.13),d=texture2D(uNoise,vWp.xz*.9);
    float near=1.-smoothstep(25.,110.,length(vWp-cameraPosition)); c*=.62+.42*a.r+.36*b.g; c*=mix(1.,.7+.6*d.g,near*.5);
    float paddy=smoothstep(.75,1.,vCol.a);
    // Grass, worn verge and bare laterite soil, each from its own photograph.
    float soil=smoothstep(-.02,.06,c.r-c.g*1.05),bareK=smoothstep(.42,.66,a.a*.6+b.g*.4)*(1.-soil); vec3 X=vec3(1.,0.,0.),Z=vec3(0.,0.,1.);
    if(near>.01){ float beach=smoothstep(.2,.3,c.r)*smoothstep(3.2,1.4,vWp.y); if(beach>.5)spread(c,L_sand,vWp.xz,X,Z,.9*near,near,.4*near,a.r); else { vec3 g=c,s=c,k; spread(c,L_grass,vWp.xz,X,Z,1.2*near*(1.-bareK),near,.3*near,a.r); if(bareK>.02){ detail(g,L_verge,vWp.xz,X,Z,1.2*near*bareK,near,.5*near); c=mix(c,g,bareK); } if(soil>.02){ k=cNor*(1.-soil); cNor=vec3(0.); spread(s,L_soil,vWp.xz,X,Z,1.1*near,near,.3*near,a.r); cNor=k+cNor*soil; float e=smoothstep(.25,.75,soil+(cH-.5)*.5); c=mix(c,s,e); } } } cRough=.95;
    if(paddy>0.){ vec2 q=vec2(vWp.x+14.*sin(vWp.z/70.),vWp.z+12.*sin(vWp.x/84.)); vec2 p=q/vec2(29.5,24.); vec2 f=abs(fract(p)-.5); float bund=smoothstep(.468,.484,max(f.x,f.y)); float r=h21(floor(p)); float rows=q.x*3.2; float fr=fwidth(rows);
      vec3 crop=mix(vec3(.13,.27,.035),vec3(.34,.33,.06),step(.66,r)*.8); crop=mix(crop,vec3(.1,.13,.09),step(r,.16)); crop*=.75+.5*b.g; crop*=mix(1.,.7+.6*abs(sin(rows*3.1416)),clamp(1.-fr,0.,1.)); c=mix(c,mix(crop,vec3(.2,.16,.07),bund),paddy); if(r<.16)cRough=mix(.9,.15,paddy*(1.-bund)); }
    float wet=uWet*smoothstep(.42,.6,a.r); c*=1.-.3*uWet; cRough=mix(cRough,.25,wet*.6);
    diffuseColor.rgb=c;
  }`,
};

const LEAF_V = 'uniform float uTime,uWind; varying vec3 vL;';
export interface Library { city: THREE.Material; road: THREE.Material; terrain: THREE.Material; leaf: THREE.Material; leafDepth: THREE.MeshDepthMaterial; glow: THREE.MeshBasicMaterial; waterNormal: THREE.Texture; noise: THREE.Texture; leafMap: THREE.Texture; dispose(): void }

export async function createLibrary(gl: THREE.WebGLRenderer, simple: boolean, texture: 512 | 1024): Promise<Library> {
  const noise = shared.uNoise.value ?? noiseTexture(), [signs, maps] = await Promise.all([shared.uSigns.value ?? signAtlas(), loadSurfaces(gl, texture)]);
  shared.uNoise.value = noise; shared.uSigns.value = signs; shared.uAlb.value = maps.albedo; shared.uSurf.value = maps.relief;
  const make = (o: THREE.MeshStandardMaterialParameters = {}): THREE.Material => (simple ? new THREE.MeshLambertMaterial(o as THREE.MeshLambertMaterialParameters) : new THREE.MeshStandardMaterial(o));
  const k = simple ? 'L' : 'S', defines = simple ? { SIMPLE: 1 } : {}, city = make(), road = make({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), terrain = make();
  patch(city, CITY, `city${k}`); patch(road, ROAD, `road${k}`); patch(terrain, TERRAIN, `terrain${k}`); for (const m of [city, road, terrain]) m.defines = { ...m.defines, ...defines };
  const leafMap = foliageAtlas(), leaf = new THREE.MeshLambertMaterial({ map: leafMap, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  const sway = (s: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uWind: shared.uWind, uAlb: shared.uAlb });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${LEAF_V}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vL=position;\n#ifdef USE_INSTANCING\n float ph=instanceMatrix[3][0]*.13+instanceMatrix[3][2]*.17; float k=position.y*position.y*.0022*uWind; float fl=length(position.xz)*.05*uWind; transformed.x+=sin(uTime*1.3+ph)*k*1.6+sin(uTime*3.7+ph+position.x)*fl; transformed.y+=sin(uTime*2.9+ph+position.z*1.3)*fl; transformed.z+=cos(uTime*1.1+ph)*k; \n#endif`);
  };
  leaf.onBeforeCompile = (s) => {
    sway(s);
    // Blossom takes the plant's own colour; the leaves around it stay green.
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
 bool bloom=uv.x>.5&&uv.x<.75&&uv.y<.5; vec3 ic=instanceColor; if(!bloom&&max(ic.r,max(ic.g,ic.b))-min(ic.r,min(ic.g,ic.b))>.42) vColor.rgb=color*.95;
#endif`);
    // Light leaks through leaves; both faces share the outward normal so crowns shade as volumes.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <common>', `#include <common>\nvarying vec3 vL; uniform mediump sampler2DArray uAlb;`)
      // Trunks and branches use the plain corner of the leaf sheet; photographed bark goes there.
      .replace('#include <map_fragment>', `#include <map_fragment>
 if(vMapUv.x>.75&&vMapUv.y>.5){ vec3 k=texture(uAlb,vec3(atan(vL.z,vL.x)*.32,vL.y*.55,${SURFACES.findIndex((q) => q.name === 'bark')}.)).rgb/${`vec3(${SURFACES.find((q) => q.name === 'bark')!.mean.join(',')})`}; diffuseColor.rgb*=mix(vec3(1.),clamp(k,.25,2.2),.85); }`);
  };
  const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: 0.42 }); leafDepth.onBeforeCompile = sway;
  const glow = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, fog: true });
  const wn = waterNormals();
  return { city, road, terrain, leaf, leafDepth, glow, waterNormal: wn, noise, leafMap, dispose() { for (const m of [city, road, terrain, leaf, leafDepth, glow]) m.dispose(); leafMap.dispose(); glow.map?.dispose(); wn.dispose(); } };
}
