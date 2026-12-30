import * as THREE from 'three';
import { ROAD_ORDER, ROADS, type RoadSpec } from '../config/roadClasses';
import { LAYERS, REPEAT, surfaceArray } from './surfaces';
import { foliageAtlas, glowTexture, noiseTexture, signAtlas, waterNormals } from './textures';

/** Uniforms shared by every world material. */
export const shared = {
  uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.3 }, uNoise: { value: null as THREE.Texture | null }, uSigns: { value: null as THREE.Texture | null }, uSurf: { value: null as THREE.Texture | null },
};
type Patch = { vHead: string; vBody: string; fHead: string; fColor: string };

function patch(m: THREE.Material, p: Patch, key: string): void {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${p.vHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.vBody}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uNight,uWet,uTime; uniform sampler2D uNoise,uSigns; float cRough=.9; float cMetal=0.; vec3 cEmis=vec3(0.),cNor=vec3(0.);\nvec3 lin(vec3 c){return c*c*(c*.305306011+.682171111)+c*.012522878;}\nfloat h21(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\nfloat band(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}\n${p.fHead}`)
      .replace('#include <color_fragment>', p.fColor)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(cNor, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cEmis;');
  };
  m.customProgramCacheKey = () => key;
}

const G = (v: number[]) => `float[${v.length}](${v.map((n) => n.toFixed(3)).join(',')})`;
const SURF = /* glsl */ `
uniform highp sampler2DArray uSurf;
const float REP[${LAYERS.length}]=${G(LAYERS.map((l) => 1 / REPEAT[l]))};
/** Adds a detail layer: tilts the normal, varies the colour, sets the roughness. T and B span the surface. */
void detail(inout vec3 c,int l,vec2 p,vec3 T,vec3 B,float bump,float vary,float near){
  if(near<.01)return; vec4 t=texture(uSurf,vec3(p*REP[l],float(l))); vec2 n=(t.xy*2.-1.)*bump*near;
  cNor+=T*n.x+B*n.y; c*=mix(1.,.5+t.z*1.12,vary*near); cRough=mix(cRough,t.w,near);
}`;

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
  fHead: `varying vec4 vTint; varying vec2 vMuv; varying vec3 vWp; varying vec3 vWn; flat varying vec3 vSurf;${SURF}`,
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
      float st=texture2D(uNoise,vec2(along*.09,vWp.y*.012)).g,k=ty==22?1.6:1.; c*=.92+.16*nz.r;
      if(abs(wn.y)<.5){ c*=mix(1.,.72+.5*st,.5*k); vec2 q=vec2(along*.35,vWp.y*.022+seed); c=mix(c,c*vec3(.55,.56,.5),smoothstep(.56,.8,texture2D(uNoise,q).g)*.34*k); }
      if(ty!=1)detail(c,2,pl,T,B,.26,.5,fine);
      if(ty==17){float s=fract(along*2.4);float w=fwidth(along*2.4);c*=mix(1.,.66+.34*smoothstep(.0,.0+w+.12,abs(s-.5)),clamp(1.4-w*1.6,0.,1.));}
    }
    if(ty==1){
      vec2 f=fract(vMuv),id=floor(vMuv); vec2 w=max(fw,vec2(.004)); float r=h21(id+seed*3.7),kind=mod(seed,3.); vec2 lo=kind<1.?vec2(.24,.3):kind<2.?vec2(.2,.28):vec2(.29,.27),hi=kind<1.?vec2(.76,.76):kind<2.?vec2(.8,.74):vec2(.71,.78);
      float open=band(f.x,lo.x,hi.x,w.x)*band(f.y,lo.y,hi.y,w.y); float frame=band(f.x,lo.x-.035,hi.x+.035,w.x)*band(f.y,lo.y-.04,hi.y+.03,w.y); float shade=band(f.x,lo.x-.1,hi.x+.1,w.x)*band(f.y,hi.y+.045,hi.y+.085,w.y);
      float keep=clamp(1.25-aa*1.15,0.,1.); vec3 wc=c; detail(wc,2,pl,T,B,.42*(1.-open),.5,fine); if(open>.5)cNor=vec3(0.);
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
      c=mix(gl,vec3(.3,.32,.33),fr*keep*.85); cRough=.1+.3*fr*keep; cMetal=.0; c*=1.-.12*step(.92,r);
      float lit=step(h21(vec2(floor(id.x*.34),id.y)+seed),.5)*uNight; cEmis+=vec3(1.,.86,.62)*lit*(1.-fr*keep)*(1.-sp)*(.3+.3*step(.8,f.y)); cEmis+=mir*.1*(1.-uNight)*(1.-fr*keep);
    } else if(ty==3||ty==12){
      float sl=max(.25,length(wn.xz)); float row=vWp.y/sl*(ty==3?3.1:5.),col=along*(ty==3?4.2:9.); float w=fwidth(row)+fwidth(col); float k=clamp(1.3-w*1.2,0.,1.);
      float a=fract(row),bb=fract(col+.5*floor(row)); float tile=(.55+.45*smoothstep(0.,.35,a))*(.72+.28*sin(bb*3.1416)); float v=h21(vec2(floor(row),floor(col+.5*floor(row))));
      detail(c,10,vec2(along,vWp.y/sl),T,B,.3,.4,fine); vec3 up=normalize(vec3(wn.x*-wn.y,1.-wn.y*wn.y,wn.z*-wn.y)+1e-4); cNor+=(T*cos(bb*3.1416)*.55-up*(1.-smoothstep(0.,.3,a))*.5)*k*near*(ty==3?1.:.4);
      c*=mix(.8,tile*(.78+.44*v),k); c=mix(c,c*vec3(.5,.42,.4),step(.9,v)*k*.8); c*=.72+.56*nz.r; c=mix(c,vec3(.07,.075,.035),smoothstep(.44,.9,nz.a*.55+nf.g*.3+nf.b*.15)*.42); cRough=.86;
    } else if(ty==4){
      float s=along*3.6; if(abs(wn.y)>.75)s=vWp.x*3.6; float w=fwidth(s),k=clamp(1.2-w*1.5,0.,1.); c*=mix(1.,.74+.26*sin(s*6.2832)*.5+.13,k); cNor+=T*cos(s*6.2832)*.5*k*near; detail(c,9,pl,T,B,.2,.4,fine); c=mix(c,vec3(.17,.07,.035),smoothstep(.48,.95,nz.a*.55+nf.g*.45)*.24); cRough=max(.42,cRough*.8); cMetal=.25;
    } else if(ty==5){ float fres=pow(1.-clamp(-dot(V,wn),0.,1.),3.); vec3 R=reflect(V,wn); cRough=.06; c=c*(.7+.3*nz.r)+mix(vec3(.02),vec3(.34,.4,.45),smoothstep(-.1,.4,R.y))*(.16+.7*fres)*(1.-.92*uNight); }
    else if(ty==6){ cEmis+=c*(uNight*4.+.02); }
    else if(ty==7||ty==30){
      float sc=ty==7?1.65:1.1; vec2 g=vWp.xz*sc; if(ty==7)g.x+=.5*floor(mod(g.y,2.)); vec2 f=fract(g),w=fwidth(g); float ln=1.-band(f.x,.03,.97,w.x+.01)*band(f.y,.03,.97,w.y+.01); float k=clamp(1.2-max(w.x,w.y)*1.3,0.,1.);
      detail(c,1,pl,T,B,ty==7?.4:.08,.4,fine); c*=mix(1.,.84+.28*h21(floor(g)),k*(ty==7?1.:.4)); c*=1.-.4*ln*k; if(ty==7){c*=.74+.5*nz.r; c=mix(c,vec3(.06,.07,.03),ln*k*smoothstep(.5,.75,nz.a)*.7);} cRough=ty==7?mix(.9,.3,uWet):.24; c*=1.-.35*uWet*step(float(ty),7.5);
    } else if(ty==8){
      vec2 f=vec2(fract(vMuv.x),vMuv.y),id=vec2(floor(vMuv.x),seed); vec2 w=max(fw,vec2(.004)); float r=h21(id*1.7+.3); vec3 wallC=c*(.85+.3*nz.r); int fk=int(vSurf.z+.5);
      float op=band(f.x,.05,.95,w.x)*band(f.y,.02,.74,w.y); vec3 inn; bool shut=fk==2||(fk!=1&&r<.1);
      if(shut){ float s=f.y*30.; float ws=fwidth(s); float q=clamp(1.-ws,0.,1.); inn=mix(lin(vec3(.36+.24*fract(r*37.),.42,.44)),lin(vec3(.24,.4,.5)),fract(r*91.))*mix(.8,.62+.42*abs(sin(s*3.1416)),q); cNor+=B*cos(s*6.2832)*.4*q*near; inn=mix(inn,inn*.4,band(f.y,.0,.035,w.y)); inn=mix(inn,vec3(.2,.09,.045),smoothstep(.6,.9,nz.a)*.5); cRough=.5; }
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
      c=mix(wallC,inn,op); if(op<.5)detail(c,2,pl,T,B,.24,.4,fine);
    } else if(ty==9){ cEmis+=c*1.6; }
    else if(ty==10){ detail(c,0,pl,T,B,.2,.6,fine); c*=.62+.7*nz.r; c*=.88+.24*nf.b; c=mix(c,c*.7,smoothstep(.62,.9,nz.a)*.5); cRough=mix(.92,.18,uWet*smoothstep(.35,.6,nz.r)); c*=1.-.45*uWet; }
    else if(ty==11){ vec4 q=texture2D(uNoise,vWp.xz*.9); c*=.35+1.3*mix(.5,q.b,near)+.25*(nz.r-.5); detail(c,8,pl*2.4,T,B,.9,.6,fine); }
    else if(ty==13){ float s=(flatS?vWp.x:along)*5.; c*=.72+.4*texture2D(uNoise,vec2(s*.2,vWp.y*.06)).g; detail(c,6,pl,T,B,.4,.8,fine); cRough=.62; }
    else if(ty==14){ c*=.6+.8*nf.g; c*=.8+.4*nz.r; }
    else if(ty==15){ float fres=pow(1.-clamp(-dot(V,wn),0.,1.),4.); cRough=.28; c*=.92+.12*nz.r; c+=vec3(.3,.34,.37)*fres*(1.-.9*uNight)*step(0.,wn.y+.3); c=mix(c,vec3(.12,.085,.055),(1.-smoothstep(.15,.7,hg))*.55); }
    else if(ty==16){ c=sgn; cRough=.55; cEmis+=sgn*uNight*.75; c*=.93+.1*nz.r; }
    else if(ty==18){ detail(c,3,pl,T,B,.8,1.,near); c*=.8+.36*nz.r; cRough=.88; }
    else if(ty==19){ detail(c,1,pl,T,B,.35,.7,near); c*=.8+.34*nz.r; if(!flatS){ float st=texture2D(uNoise,vec2(along*.16,vWp.y*.014)).g; c*=.7+.56*st; c=mix(c,vec3(.05,.055,.035),smoothstep(.6,.84,nz.a)*.45); } cRough=.86; }
    else if(ty==20){ detail(c,8,pl,T,B,.4,.6,near); c*=.72+.5*nz.r; c=mix(c,vec3(.09,.11,.03),smoothstep(.52,.74,nz.a)*.55); c*=1.-.3*uWet; cRough=mix(.95,.4,uWet); }
    else if(ty==21){ detail(c,1,pl,T,B,.6,.8,near); vec2 q=flatS?vec2(0.,vMuv.y/.92):vMuv/vec2(2.,1.5); vec2 f=fract(q),w=fwidth(q)+.012; float ln=max(flatS?0.:1.-band(f.x,.012,.988,w.x),1.-band(f.y,flatS?.03:.014,flatS?.97:.986,w.y)); float k=clamp(1.2-max(w.x,w.y)*1.6,0.,1.); c*=1.-.55*ln*k; c*=mix(1.,.86+.24*h21(floor(q)+seed),k); if(!flatS){ float st=texture2D(uNoise,vec2(along*.16,vWp.y*.014)).g; c*=.66+.6*st; c=mix(c,vec3(.05,.055,.035),smoothstep(.58,.82,nz.a)*.5);} cRough=.88; }
    else if(ty==23){ detail(c,5,pl,T,B,.7,1.,near); c*=.78+.4*nz.r; c=mix(c,vec3(.05,.06,.03),smoothstep(.6,.85,nz.a)*.35); cRough=mix(cRough,.3,uWet*.7); }
    else if(ty==24){ detail(c,9,pl,T,B,.6,.7,near); c=mix(c,vec3(.15,.06,.028),smoothstep(.42,.68,nz.a*.6+nf.g*.4)*.8); cRough=.7; cMetal=.2; }
    else if(ty==25){ float s=(flatS?length(vMuv):vMuv.x)*.5; float w=fwidth(s)+.01; vec3 kc=mix(vec3(.045),vec3(.6,.59,.54),band(fract(s),.0,.5,w)); c=mix(kc,vec3(.3),smoothstep(.5,1.,w)); detail(c,1,pl,T,B,.6,.6,near); c=mix(c,vec3(.26,.23,.19),smoothstep(.5,.7,nf.r)*.55); }
    else if(ty==26){ float s=(along+vWp.y)*1.5; float w=fwidth(s)+.01; c=mix(vec3(.62,.43,.04),vec3(.03),band(fract(s),.0,.5,w)); detail(c,1,pl,T,B,.4,.4,near); }
    else if(ty==27){ float ph=mod(uTime+seed-22.*floor(vSurf.z/3.),44.); float asp=ph<18.?2.:ph<21.?1.:0.; float on=step(abs(mod(vSurf.z,3.)-asp),.5); c*=.1+.5*on; cEmis+=lin(vTint.rgb)*on*(1.4+1.6*uNight); }
    else if(ty==28){ detail(c,4,pl,T,B,.9,1.,near); c*=.76+.44*nz.r; c=mix(c,vec3(.045,.06,.022),smoothstep(.44,.9,nz.a*.55+nf.g*.45)*.45); cRough=.94; }
    else if(ty==29){ detail(c,7,pl,T,B,.9,.9,near); c*=.7+.55*nz.r; c=mix(c,vec3(.2,.17,.07),smoothstep(.55,.8,nz.a)*.4); cRough=.96; }
    // Where things meet the ground: contact shade, monsoon splash and moss in damp corners.
    if(hg<24.&&!flatS&&ty!=6&&ty!=9&&ty!=16&&ty!=27&&ty!=15){ float n=texture2D(uNoise,vec2(along*.4,seed)).g; c*=mix(.62,1.,smoothstep(-.05,.42,hg)); if(wall||ty==8&&vMuv.y<.02||ty==18||ty==19||ty==21){ c=mix(c,vec3(.17,.085,.045),(1.-smoothstep(.05,.35+.5*n,hg))*.42); c=mix(c,vec3(.05,.065,.025),(1.-smoothstep(.0,.9,hg))*smoothstep(.5,.7,nz.a)*.5); } }
    if(ty!=6&&ty!=9&&wn.y>.6) { c*=1.-.25*uWet; cRough=mix(cRough,.3,uWet*.7); }
    diffuseColor.rgb=c;
  }`,
};

const R = (f: (r: RoadSpec) => number) => G(ROAD_ORDER.map((k) => f(ROADS[k])));
const ROAD: Patch = {
  vHead: 'attribute vec4 road; flat varying vec3 vRoad; varying vec2 vMuv; varying vec3 vWp;',
  vBody: 'vRoad=road.xyz; vMuv=uv; vWp=(modelMatrix*vec4(position,1.)).xyz;',
  fHead: `flat varying vec3 vRoad; varying vec2 vMuv; varying vec3 vWp;${SURF}
const float LN[6]=${R((r) => r.lanes)}; const float LW[6]=${R((r) => r.lane)}; const float MD[6]=${R((r) => r.median / 2)}; const float DR[6]=${R((r) => (r.drain === 'covered' ? 1 : 0))};
/** Direction arrow pointing to +v. h bends it: -1 left, 1 right. */
float arrow(vec2 p,float h,float w){ float s=band(p.x,-.075,.075,w)*band(p.y,-1.9,.9,w); float hd=step(.9,p.y)*step(p.y,1.9)*(1.-smoothstep((1.9-p.y)*.42-w,(1.9-p.y)*.42+w,abs(p.x))); float m=max(s,hd);
  if(abs(h)>.5){ vec2 q=vec2(p.x*h,p.y); m=max(m,band(q.x,.0,.5,w)*band(q.y,-.62,-.4,w)); m=max(m,step(.5,q.x)*step(q.x,1.05)*(1.-smoothstep((1.05-q.x)*.62-w,(1.05-q.x)*.62+w,abs(q.y+.51)))); } return m; }`,
  fColor: /* glsl */ `
  {
    vec4 a=texture2D(uNoise,vWp.xz*.021),b=texture2D(uNoise,vWp.xz*.24); float dist=length(vWp-cameraPosition),near=1.-smoothstep(40.,95.,dist),fine=1.-smoothstep(16.,46.,dist);
    vec3 c=vec3(.074,.073,.074)*(.72+.6*a.r)*(.86+.28*b.b); vec3 X=vec3(1.,0.,0.),Z=vec3(0.,0.,1.);
    float half_=vRoad.x,x=vMuv.x,ax=abs(x),y=vMuv.y,L=vRoad.z; float w=fwidth(x)*.7+.008,wy=fwidth(y)*.7+.012; int code=int(floor(vRoad.y+.5)); bool lane=code>=0; int k=lane?code%8:0,fl=lane?code/8:0;
    vec2 rp=lane?vec2(x,y):vWp.xz;
    // Repair patches with a sealed edge, cracks and shallow potholes.
    vec2 pc=vec2(3.1,6.7),pi=floor(rp/pc),pf=fract(rp/pc); float pr=h21(pi+3.); vec2 ps=vec2(.12+.2*fract(pr*31.),.1+.28*fract(pr*57.)); float pt=step(.8,pr)*band(pf.x,ps.x,.92-ps.x*.4,.012)*band(pf.y,ps.y,.95-ps.y*.6,.008),pe=step(.8,pr)*band(pf.x,ps.x-.02,.94-ps.x*.4,.012)*band(pf.y,ps.y-.01,.96-ps.y*.6,.008);
    c=mix(c,vec3(.022),(pe-pt)*.75*near); c=mix(c,c*.62+.004,pt*.8);
    float cr=1.-smoothstep(.0,.02,abs(a.g-.5+(b.r-.5)*.09)); c*=1.-.45*cr*near*(1.-pt)*smoothstep(.45,.6,a.a);
    float hole=smoothstep(.8,.84,b.a)*smoothstep(.56,.66,a.a)*(1.-pt); c=mix(c,vec3(.12,.072,.045),hole*.75);
    detail(c,0,vWp.xz,X,Z,.2*(1.-pt*.4),.6,fine); cRough=.93;
    if(lane){
      float lanes=LN[k],lw=LW[k],med=MD[k],dx=ax-med; float wear=.42+.58*smoothstep(.28,.55,b.r); vec3 white=vec3(.64,.63,.59),yel=vec3(.7,.44,.05);
      // Wheel paths are polished and darker, oil runs down lane centres, braking marks build up before stop lines.
      float lp=fract(dx/lw),wp=band(lp,.17,.33,.07)+band(lp,.67,.83,.07); c*=1.-.15*wp; c*=1.-.1*band(lp,.42,.58,.08)*b.g*1.6; cRough-=.1*wp;
      float da=y,db=L-y,da2=mod(float(fl),2.)>.5?da:99.,db2=mod(floor(float(fl)/2.),2.)>.5?db:99.; float d=min(da2,db2); bool A=da2<db2; bool appr=A?x>0.:x<0.; int e=A?0:1; bool zeb=(fl&(A?4:8))!=0,sig=(fl&(A?16:32))!=0;
      if(appr&&d<30.)c*=1.-.22*wp*smoothstep(30.,6.,d);
      float sk=step(.93,h21(vec2(floor(y/23.),floor(dx/lw)*3.+7.)))*band(lp,.2,.27,.02)+step(.955,h21(vec2(floor(y/19.),floor(dx/lw)+3.)))*band(lp,.72,.79,.02); c*=1.-.5*sk*smoothstep(0.,.3,fract(y/23.))*(1.-smoothstep(.5,1.,fract(y/23.)))*near;
      float m=0.,my=0.; bool jn=d<(sig?26.:11.); float end=min(d,min(da,db)+40.); float per=k==0?9.:k==1?6.:7.5,on=per/3.; float dash=band(mod(y,per),.0,on,wy);
      float open=step(zeb?5.7:1.8,d);
      if(lanes>1.5){ for(float i=1.;i<lanes-.5;i++)m=max(m,band(dx,i*lw-.055,i*lw+.055,w)*(jn&&appr?1.:dash)*open); m=max(m,band(dx,lanes*lw-.02,lanes*lw+.12,w)*open); my=band(dx,.16,.29,w)*open; }
      else if(k<4){ m=max(m,band(ax,-1.,.06,w)*(jn?1.:dash)*open); m=max(m,band(ax,lw-.02,lw+.09,w)*open*(k==2?.8:1.)); }
      else if(k==4)m=max(m,band(ax,-1.,.045,w)*band(mod(y,6.),.0,1.5,wy)*open*.85);
      float in_=step(med+.3,ax)*step(ax,half_-.25);
      if(zeb){ m=max(m,band(d,1.3,4.3,wy)*band(fract(x/1.),.22,.76,fwidth(x)+.01)*in_); }
      if(appr&&d<90.&&k<5){ float s0=zeb?5.2:1.1; m=max(m,band(d,s0,s0+(k==1?.32:.24),wy)*in_*(k==4?.7:1.)); }
      if(appr&&d<30.&&(k==1||k==3)&&L>44.){ float li=floor(dx/lw); vec2 q=vec2((dx-(li+.5)*lw),-(d-(sig?16.:13.))); if(li<lanes&&abs(q.y)<2.4){ float h=lanes>1.5?(li<.5?1.:-1.):0.; m=max(m,arrow(vec2(-q.x,q.y),h,w*1.6)); } }
      c=mix(c,white,clamp(m,0.,1.)*wear*.94); c=mix(c,yel,my*wear*.94); cRough=mix(cRough,.6,max(m,my)*wear);
      // Raised reflective studs on lane lines, bright in headlights and street light.
      if(k<4){ float sy=abs(mod(y+per*.33,per*(k==0?1.:2.))-per*.5); float sx=lanes>1.5?min(abs(dx-lw),abs(dx-.42)):ax; if(k==0)sx=min(sx,abs(dx-2.*lw)); float st=(1.-smoothstep(.05,.05+w,sx))*(1.-smoothstep(.05,.05+wy,sy))*open; vec3 sc=dx<.6&&lanes>1.5?vec3(1.,.55,.08):vec3(.9,.92,.85); c=mix(c,sc*.7,st); cEmis+=sc*st*uNight*1.3; }
      // Manhole covers, and gully gratings by the kerb over the drain.
      if(k!=0){ vec2 mc=vec2((k<4?.52:.4)*lw*(h21(vec2(floor(y/43.),2.))<.5?1.:-1.)+(lanes>1.5?sign(x)*(med+lw*.0):0.),21.); vec2 q=vec2(x-mc.x,mod(y,43.)-mc.y); float r=length(q); float mh=1.-smoothstep(.34,.34+w,r); float rim=band(r,.31,.38,w); vec2 g=abs(fract(q*9.)-.5); c=mix(c,vec3(.05,.047,.044)*(.7+.9*step(.28,max(g.x,g.y))),mh*(1.-pt)); c=mix(c,vec3(.13,.125,.12),rim*.6); cRough=mix(cRough,.55,mh); }
      if(DR[k]>.5){ float gy=mod(y,18.)-9.,gx=half_-ax; float gr=band(gx,.06,.42,w)*band(gy,-.45,.45,wy); c=mix(c,mix(vec3(.01),vec3(.11,.1,.095),step(.5,fract(gy*9.))),gr*near); c*=1.-.3*band(gy,-1.4,1.4,.5)*smoothstep(.9,.1,gx)*b.g; }
      c=mix(c,vec3(.15,.095,.06),smoothstep(half_-(k>3?.9:.55),half_,ax)*(k>3?.7:.42)*(.4+a.r));
    }
    float pud=smoothstep(.5,.62,a.r+hole*.3)*uWet; c*=1.-.45*uWet; cNor*=1.-pud; cRough=mix(mix(cRough,.5,uWet),.03,pud);
    diffuseColor.rgb=c;
  }`,
};

const TERRAIN: Patch = {
  vHead: 'attribute vec4 tcol; varying vec4 vCol; varying vec3 vWp;',
  vBody: 'vCol=tcol; vWp=(modelMatrix*vec4(position,1.)).xyz;',
  fHead: `varying vec4 vCol; varying vec3 vWp;${SURF}`,
  fColor: /* glsl */ `
  {
    vec3 c=lin(vCol.rgb); vec4 a=texture2D(uNoise,vWp.xz*.017),b=texture2D(uNoise,vWp.xz*.13),d=texture2D(uNoise,vWp.xz*.9);
    float near=1.-smoothstep(25.,110.,length(vWp-cameraPosition)); c*=.62+.42*a.r+.36*b.g; c*=mix(1.,.45+1.1*mix(d.g,d.b,.4),near*.8);
    float paddy=smoothstep(.75,1.,vCol.a);
    // Grass and bare laterite soil each bring their own relief close up.
    float fine=1.-smoothstep(18.,60.,length(vWp-cameraPosition)),soil=smoothstep(-.02,.06,c.r-c.g*1.05); detail(c,7,vWp.xz,vec3(1.,0.,0.),vec3(0.,0.,1.),.8*(1.-soil),.7*(1.-soil),fine); detail(c,8,vWp.xz,vec3(1.,0.,0.),vec3(0.,0.,1.),.35*soil,.45*soil,fine); cRough=.95;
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
  shared.uNoise.value = noise; shared.uSigns.value = signs; shared.uSurf.value ??= surfaceArray();
  const make = (o: THREE.MeshStandardMaterialParameters = {}): THREE.Material => (simple ? new THREE.MeshLambertMaterial(o as THREE.MeshLambertMaterialParameters) : new THREE.MeshStandardMaterial(o));
  const k = simple ? 'L' : 'S', city = make(), road = make({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), terrain = make();
  patch(city, CITY, `city${k}`); patch(road, ROAD, `road${k}`); patch(terrain, TERRAIN, `terrain${k}`);
  const leafMap = foliageAtlas(), leaf = new THREE.MeshLambertMaterial({ map: leafMap, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  const sway = (s: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uWind: shared.uWind });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${LEAF_V}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vH=position.y;\n#ifdef USE_INSTANCING\n float ph=instanceMatrix[3][0]*.13+instanceMatrix[3][2]*.17; float k=position.y*position.y*.0022*uWind; float fl=length(position.xz)*.05*uWind; transformed.x+=sin(uTime*1.3+ph)*k*1.6+sin(uTime*3.7+ph+position.x)*fl; transformed.y+=sin(uTime*2.9+ph+position.z*1.3)*fl; transformed.z+=cos(uTime*1.1+ph)*k; \n#endif`);
  };
  leaf.onBeforeCompile = (s) => {
    sway(s);
    // Blossom takes the plant's own colour; the leaves around it stay green.
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
 bool bloom=uv.x>.5&&uv.x<.75&&uv.y<.5; vec3 ic=instanceColor; if(!bloom&&max(ic.r,max(ic.g,ic.b))-min(ic.r,min(ic.g,ic.b))>.42) vColor.rgb=color*.95;
#endif`);
    // Light leaks through leaves; both faces share the outward normal so crowns shade as volumes.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <common>', '#include <common>\nvarying float vH;');
  };
  const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: 0.42 }); leafDepth.onBeforeCompile = sway;
  const glow = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, fog: true });
  const wn = waterNormals();
  return { city, road, terrain, leaf, leafDepth, glow, waterNormal: wn, noise, leafMap, dispose() { for (const m of [city, road, terrain, leaf, leafDepth, glow]) m.dispose(); leafMap.dispose(); glow.map?.dispose(); wn.dispose(); } };
}
