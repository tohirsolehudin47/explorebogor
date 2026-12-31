'use strict';
// Terrain adaptation of Bogor Country / UIKA Virtual Map. East +X, south +Z, metres.
const atlas=window.roadAtlas={cache:new Map, pending:new Map,
read(k,values){this.cache.set(k,values);if(this.cache.size>6)this.cache.delete(this.cache.keys().next().value)},
async get(key){
 let k=key.split('_').map(n=>Math.floor(n/4)).join('_');
 if(!DATA.regions.includes(k))throw Error('outside map');
 if(!this.cache.has(k)&&!this.pending.has(k))this.pending.set(k,new Promise((ok,no)=>{
 let tag=document.createElement('script');tag.src='peta/'+k+'.js';tag.onload=()=>{tag.remove();ok()};tag.onerror=()=>{tag.remove();no(Error(k))};document.head.append(tag)
 }).finally(()=>this.pending.delete(k)));
 await this.pending.get(k);
 return Uint8Array.from(atob(this.cache.get(k)[key]),c=>c.charCodeAt(0))
}};
const Terrain=(()=>{
 const T=THREE, B={ubin:new Map,on:true,pol:DATA.camp.lantai.p,m:{p:1,d:120,j:475}},U={world:{},rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}},
 TS=500,SEL=25,N=21,SC=1,DAS='art/',VD='',cl=T.MathUtils.clamp,lerp=T.MathUtils.lerp,hal=t=>{t=cl(t,0,1);return t*t*(3-2*t)},keKota=(e,s)=>({e,s}),A=()=>({player:{pos:hero},cam:{}});
 let worker,ID=0,requests=new Map();
 function minta(k,o){
 if(!worker){
 let url=URL.createObjectURL(new Blob([TILE_WORKER],{type:'text/javascript'}));worker=new Worker(url);URL.revokeObjectURL(url);
 worker.onmessage=async ({data:m})=>{
 if(m.paket){let key=m.paket;try{let bytes=await window.roadAtlas.get(key);worker.postMessage({key,bytes},[bytes.buffer])}catch(e){console.warn('Region',key,e.message);worker.postMessage({key})}return}
 const cb=requests.get(m.id);if(cb){requests.delete(m.id);m.galat?cb[1](Error(m.galat)):cb[0](m)}};
 worker.onerror=e=>{console.error('Peta',e.message);B.error=true;for(let cb of requests.values())cb[1](Error('Peta'));requests.clear()};
 worker.postMessage({k:'mulai',ada:DATA.ix.ada,px:DATA.ix.px,pol:B.pol})
 }
 return new Promise((ok,no)=>{const id=++ID;requests.set(id,[ok,no]);worker.postMessage({k,id,...o})})
 }

  /* ---------- 1. bahan ---------- */
  const uB = { planeImage:{value:null},useMirror:{value:0},viewport:{value:new T.Vector2(1,1)},tD1: { value: null }, tD2: { value: null }, uMalam: { value: 0 }, uBasah: { value: 0 }, uWkt: { value: 0 }, uLangit: { value: new T.Color(.5, .6, .75) }, uPus: { value: new T.Vector2() }, uR: { value: 1200 }, uTur: { value: 36 }, uR0: { value: 0 } };
  const DERAU = 'float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float nz(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }';
  const FRAG = 'varying vec4 vB; varying vec2 vUb; varying float vY; uniform sampler2D tD1,tD2; uniform float uMalam,uBasah,uWkt,uR0; uniform vec2 uPus; varying vec2 vPk; uniform vec3 uLangit; float gK=0.,gM=0.; vec3 gE=vec3(0.); ' + DERAU;
  B.uB = uB;
  const bahan = B.bahan = function (isi, opsi, vtx) {
    const m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .94, metalness: 0 }, opsi));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uB); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB; varying vec4 vB; varying vec2 vUb; varying float vY; uniform vec2 uPus; uniform float uR,uTur; varying vec2 vPk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=aB; vUb=uv; vY=position.y; vPk=position.xz;' + (vtx || ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <color_fragment>', '#include <color_fragment>\n' + isi).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,gK); roughnessFactor=mix(roughnessFactor,.35,uBasah*.7*(1.-gK));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.55,gM);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE;');
      if(isi===F_JALAN)s.fragmentShader='uniform sampler2D planeImage;uniform vec2 viewport;uniform float useMirror;\n'+s.fragmentShader.replace('#include <opaque_fragment>','if(useMirror>.5){vec2 coord=gl_FragCoord.xy/viewport;coord.y=1.-coord.y;coord.x+=.002*sin(vUb.y*12.+uWkt*3.);vec3 reflection=texture2D(planeImage,coord).rgb;float amount=.10+.29*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);outgoingLight=mix(outgoingLight,reflection,amount);}\n#include <opaque_fragment>');
    }; let hs = 0; for (let i = 0; i < isi.length; i++) hs = hs * 31 + isi.charCodeAt(i) | 0; const kunci = 'bogor' + hs + (vtx || '').length; m.customProgramCacheKey = () => kunci; return m;
  };
  const F_TANAH = `{ vec4 k=vB/255.; float jr=length(vViewPosition),dk=1.-smoothstep(60.,260.,jr); vec3 a=texture2D(tD1,vUb/5.).rgb,b=texture2D(tD1,vUb/31.25).rgb; float g=mix(a.r,a.g,clamp(k.z*1.3,0.,1.)); vec3 c=diffuseColor.rgb;
    c*=mix(1.,.45+1.1*g,dk*.75+.1)*(.66+.68*b.r); c=mix(c,c*vec3(1.25,.98,.72),smoothstep(.52,.8,b.g)*.45*(1.-k.w));
    if(k.x>.02){ float h=vY/1.6,e=abs(fract(h)-.5)*2.; float br=.5+.5*sin((vUb.x*.82+vUb.y*.57)*7.85); vec3 s=mix(c*vec3(.72,.78,.62),c*vec3(1.12,1.1,.8),mix(.5,br,dk)); float pet=nz(floor(vUb/31.25)*7.3+floor(h)*3.1); s=mix(s,pet>.62?vec3(.12,.155,.13):s*(.8+.45*pet),.75); s=mix(s,c*vec3(.55,.62,.4),smoothstep(.8,.97,e)); c=mix(c,s,k.x); }
    if(k.y>.02){ float r=vUb.x*.6+vUb.y*.8+nz(vUb/14.)*5.; float br=smoothstep(.25,.6,.5+.5*sin(r*4.2)); c=mix(c,mix(c*vec3(.5,.45,.4),c*1.18,mix(.62,br,dk)),k.y); }
    if(k.z>.02){ float p=smoothstep(.42,.62,nz(vUb/9.)*.65+b.b*.5); c=mix(c,mix(c,vec3(.30,.29,.27)*(.6+.8*a.b),p*.75),k.z); }
    if(k.w>.35){ float w=smoothstep(.35,.6,k.w),o=nz(vUb*.9+uWkt*.35)*.6+nz(vUb*2.7-uWkt*.5)*.4; c=mix(c,mix(vec3(.035,.075,.065),uLangit*.55,.25+.35*o),w); gK=max(gK,w*.92); }
    diffuseColor.rgb=c; }`;
  const F_JALAN = `{ float k=floor(vB.x+.5),dj=vB.y/8.,lw=vB.z/8.,fl=floor(vB.w+.5),hw=lw*.5,x=vUb.x,s=vUb.y,jr=length(vViewPosition),dk=1.-smoothstep(50.,220.,jr); bool simpul=fl>7.5; float satu=mod(fl,2.); if(simpul) hw=99.;
    vec2 q=simpul?vUb*hw*.02:vec2(x,s); vec3 a=texture2D(tD1,vec2(x,s)/3.4).rgb,b=texture2D(tD1,vec2(x,s)/23.).rgb; float px=max(fwidth(x),.012); vec3 c=vec3(.082,.082,.086)*(.55+.9*mix(.5,a.b,dk))*(.72+.56*b.b); float lap=nz(vec2(x*.35,s*.05)); c*=.86+.28*lap;
    if(k>10.5&&k<11.5||k>12.5){ float t=nz(vec2(x*.8,s*.5-uWkt*.9))*.6+nz(vec2(x*2.3,s*1.4-uWkt*1.7))*.4,tp=smoothstep(.62,1.,abs(x)/hw); c=mix(mix(vec3(.075,.095,.055),vec3(.055,.115,.095),t),uLangit*.5,.06+.12*t); c=mix(c,vec3(.10,.085,.06)*(.6+.8*a.g),tp); gK=max(gK,.85*(1.-tp)); }
    else if(k>9.5&&k<10.5){ float bl=.5+.9*a.g; c=vec3(.17,.155,.14)*bl; float n=lw>6.?2.:1.,w=lw/n,u=mod(x+hw,w)-w*.5; float bt=step(abs(u),1.05)*smoothstep(.32,.28,abs(mod(s,.62)-.31)*2.); c=mix(c,vec3(.24,.225,.21),bt*mix(.4,1.,dk)); float re=smoothstep(.09,.05,abs(abs(u)-.53)); c=mix(c,vec3(.36,.33,.31),re); gK=max(gK,re*.7); }
    else if(k>8.5&&k<9.5){ c=vec3(.19,.135,.085)*(.55+.9*a.g)*(.8+.4*b.g); float r=smoothstep(.5,.2,abs(abs(x)-hw*.55)); c*=1.-.25*r; c=mix(c,vec3(.10,.13,.05)*(.5+a.r),smoothstep(.75,1.,abs(x)/hw)*.7); }
    else if(k>7.5&&k<8.5){ vec3 p=texture2D(tD2,vec2(x,s)/1.9).rgb; c=vec3(.27,.255,.235)*(.45+1.05*mix(.5,p.r,dk)); }
    else { if(k>6.5&&k<7.5) c=mix(c,vec3(.21,.205,.195)*(.6+.8*a.g),.6); float roda=smoothstep(.55,.0,abs(mod(abs(x)+.1,3.3)-1.65)-.55); c*=1.-.12*roda; if(k<8.) c=mix(c,vec3(.16,.14,.115)*(.6+.8*a.g),smoothstep(hw-.55,hw,abs(x))*.6*(simpul?0.:1.));
      if(!simpul&&k<4.5&&dj>1.){ float m=0.,jl=smoothstep(7.,9.,dj),L=max(1.,floor(lw/3.2+.35)),pj=step(mod(s,9.),4.),lam=clamp(px*3.-.1,0.,1.); if(k<3.5) m=max(m,smoothstep(.07+px,.07,abs(abs(x)-(hw-.38)))*.75);
        if(satu>.5||k<.5){ if(L>1.5){ float u=(x+hw)/lw*L,d=abs(fract(u+.5)-.5)*lw/L; if(u>.5&&u<L-.5) m=max(m,smoothstep(.065+px,.065,d)*pj); } }
        else if(lw>9.){ float d=abs(abs(x)-.16); m=max(m,smoothstep(.06+px,.06,d)); float H=max(1.,floor(L*.5)); if(H>1.5){ float u=abs(x)/hw*H,e=abs(fract(u+.5)-.5)*hw/H; if(u>.5&&u<H-.5) m=max(m,smoothstep(.06+px,.06,e)*pj); } }
        else if(lw>5.4) m=max(m,smoothstep(.06+px,.06,abs(x))*step(mod(s,6.),2.6));
        float zb=(k>.5&&k<3.5&&lw>6.&&dj>3.4&&dj<6.2&&h2(vec2(floor(s/45.),lw))>.6)?step(.5,fract((x+hw)/1.))*step(abs(x),hw-.5):0.; m=max(m*jl,zb); m*=.55+.6*a.b; c=mix(c,vec3(.72,.71,.66),clamp(m,0.,1.)*mix(1.,.55,lam)*.86); } }
    if(k<6.5||fl>3.5){ float J=k<3.5?34.:42.,d=mod(s-12.+J*.5,J)-J*.5; if(!simpul) gE+=c*vec3(1.,.72,.40)*uMalam*(k<4.5?2.4:.5)*exp(-d*d*.011); }
    float g=smoothstep(.58,.72,nz(vUb*.32+40.))*uBasah; c*=1.-.35*uBasah; c=mix(c,uLangit*.42,g*.55); gK=max(gK,g*.95);
    diffuseColor.rgb=c; }`;
  const F_GEDUNG = `{ float ty=floor(vB.x+.5),sd=vB.y/255.,nl=vB.z,kd=floor(vB.w+.5),jr=length(vViewPosition); vec3 c=diffuseColor.rgb;
    if(kd<1.5){ vec2 q=floor(vUb),f=fract(vUb),a=max(fwidth(vUb)*.75,vec2(.004)); float lam=clamp(max(a.x,a.y)*2.6-.35,0.,1.),r=h2(q+sd*71.+3.),r2=h2(q*1.7+sd*31.+5.); bool dsr=vUb.y>=0.&&q.y<.5,dp=kd<.5; float ada=1.,sis=0.; vec2 ct=vec2(.5,.54),sz=vec2(.24,.21);
      c*=.84+.32*texture2D(tD2,vUb*vec2(.62,.66)+sd).g; c*=mix(.70,1.,smoothstep(-.05,.45,vUb.y)); c*=mix(.74,1.,smoothstep(.0,.22,nl-vUb.y)); c*=1.-.16*smoothstep(.55,.95,nz(vec2(vUb.x*3.1+sd*50.,vUb.y*.35)));
      vec3 krg=sd<.3?vec3(.16,.09,.05):sd<.62?vec3(.72,.71,.68):vec3(.10,.105,.11); float nyl=.42,pintu=0.; vec3 pc=vec3(.17,.085,.045);
      if(ty<.5){ if(!dp) ada=step(.52,r); if(dp&&dsr&&q.x==floor(sd*2.99)) { ct=vec2(.5,.33); sz=vec2(.15,.33); pintu=1.; pc=sd<.5?vec3(.20,.10,.05):vec3(.12,.17,.15); } if(sd>.55&&vUb.y<.28&&vUb.y>0.&&dp) c*=vec3(.62,.58,.54); }
      else if(ty<1.5){ sz=vec2(.33,.25); krg=vec3(.12,.125,.13); if(!dp) ada=step(.86,r); if(dp&&dsr){ ct=vec2(.5,.40); sz=vec2(.455,.40); nyl=.8; if(r2<.34){ pintu=1.; pc=mix(vec3(.30,.31,.32),vec3(.13,.22,.30),step(.5,sd))*(.72+.28*sin(vUb.y*95.)*(1.-lam)); } } }
      else if(ty<2.5||ty>7.5){ sz=vec2(.46,.29); krg=vec3(.62,.63,.64); nyl=.22; if(sd>.6) sz=vec2(.5,.33); }
      else if(ty<3.5){ sz=vec2(.17,.30); ct=vec2(.5,.45); krg=vec3(.78,.74,.62); nyl=.75; if(dp&&dsr&&abs(q.x-floor(sd*3.))<.5) sz=vec2(.26,.40); }
      else if(ty<4.5){ sz=vec2(.42,.20); ct=vec2(.5,.60); krg=vec3(.74,.73,.69); nyl=.06; if(vUb.y<.34) c=mix(c,c*vec3(.38,.62,.45),.8); if(dp&&dsr&&r2<.3){ ct=vec2(.5,.36); sz=vec2(.17,.36); pintu=1.; pc=vec3(.12,.22,.17);} }
      else if(ty<5.5){ c*=.86+.14*sin(vUb.x*6.2832*9.)*(1.-lam); ct=vec2(.5,.84); sz=vec2(.44,.07); nyl=.25; if(dp&&q.x==1.){ ct=vec2(.5,.34); sz=vec2(.42,.34); pintu=1.; pc=vec3(.22,.25,.28)*(.8+.2*sin(vUb.y*120.)*(1.-lam)); } }
      else { if(dsr&&dp){ ct=vec2(.5,.42); sz=vec2(.49,.40); nyl=.95; } else { ada=step(.88,r)*(dp?1.:0.); sz=vec2(.44,.40); nyl=1.; } vec2 g=abs(fract(vUb*vec2(2.,2.))-.5); c*=1.-.12*smoothstep(.47,.5,max(g.x,g.y))*(1.-lam); }
      if(vUb.y<0.||vUb.y>nl-.06) ada=0.; vec2 d=abs(f-ct)-sz; if(ty>2.5&&ty<3.5&&f.y>ct.y+sz.y-sz.x*.9){ vec2 e=f-vec2(ct.x,ct.y+sz.y-sz.x*.9); d=vec2(length(e*vec2(1.,.8))-sz.x); }
      vec2 m2=smoothstep(a,-a,d); float m=m2.x*m2.y,mk=smoothstep(a.x,-a.x,d.x-.035)*smoothstep(a.y,-a.y,d.y-.035); m=mix(m,clamp(sz.x*sz.y*4.,0.,1.),lam)*ada; mk=mix(mk,m,lam)*ada; c=mix(c,krg,(mk-m*.0)*.92);
      if(m>.001){ vec3 g; if(pintu>.5) g=pc*(.85+.3*step(.5,fract(f.x*4.))); else { vec2 w=(f-ct)/sz; float tr=smoothstep(.05,.0,abs(w.x)-.02)*step(ty,2.9)+0.; g=mix(vec3(.022,.028,.034),uLangit*.5,.18+.30*clamp(w.y*.5+.5,0.,1.)+.12*r); if(r2>.55&&ty<1.5) g=mix(g,vec3(.35,.31,.26),.45*step(w.x*(r>.5?1.:-1.),.1)); if(ty>.5&&ty<1.5&&dsr&&dp){ float rak=step(.55,fract(vUb.y*4.6)); g=mix(vec3(.05,.045,.04),vec3(h2(floor(vUb*vec2(9.,4.6))+sd),h2(floor(vUb*vec2(9.,4.6))+7.),h2(floor(vUb*vec2(9.,4.6))+13.))*.42,rak*(1.-lam)); } g=mix(g,krg,tr*(1.-lam)*.8); gK=max(gK,m*(ty>.5&&ty<1.5&&dsr?.35:.93)); float ny=step(1.-nyl,h2(q+sd*17.+floor(uWkt/97.+r*3.))); vec3 lp=mix(vec3(1.,.66,.34),vec3(.85,.92,1.),step(.62,r2)*step(.5,ty)); gE+=lp*ny*uMalam*m*(.55+.5*r)*(ty>.5&&dsr?1.5:.85); } c=mix(c,g,m); }
      if(ty>.5&&ty<2.9&&nl>1.5){ float s=smoothstep(.93,.95,f.y)*(1.-lam); c*=1.-.22*s; }
      gE+=c*vec3(1.,.74,.46)*uMalam*.20*exp(-max(vUb.y,0.)*1.5); }
    else if(kd<2.5){ float g=texture2D(tD2,vUb/2.6).b,l=1.-smoothstep(40.,150.,jr); c*=mix(.92,.42+1.12*g,l)*(.76+.42*texture2D(tD1,vUb/17.+sd).g); }
    else if(kd<3.5){ c*=.6+.7*texture2D(tD1,vUb/8.+sd).g; }
    else if(kd<4.5){ c*=.9+.16*texture2D(tD2,vUb*.3).g; gE+=c*vec3(1.,.74,.46)*uMalam*.03; }
    else if(kd<5.5){ c*=.80+.24*sin(vUb.x*22.)*(1.-smoothstep(25.,90.,jr)); c=mix(c,c*vec3(1.2,.8,.58),smoothstep(.56,.8,nz(vUb*.33+sd*9.))*.55); gK=.35; gM=.35; }
    else if(kd<6.5){ vec2 u=vec2(vUb.x,vUb.y); float b=step(.24,u.y)*step(u.y,.62)*step(.5,u.x)*step(.36,h2(vec2(floor(u.x*3.6),sd*99.)))*step(.16,fract(u.x*3.6)); c=mix(c,vec3(.86),b*.85*(1.-smoothstep(30.,80.,jr))); gE+=c*uMalam*.75; }
    else if(kd<7.5){ gE+=vec3(1.,.80,.50)*uMalam*7.; }
    else if(kd<8.5){ vec3 p=texture2D(tD2,vUb/1.7).rgb; c*=mix(.95,.45+1.1*p.r,1.-smoothstep(25.,110.,jr)); gE+=c*vec3(1.,.72,.42)*uMalam*.16; }
    else { gK=.5; gM=.45; gE+=c*uMalam*.10; }
    diffuseColor.rgb=c; }`;
  const F_JAUH = `{ if(distance(vPk,uPus)<uR0) discard; vec3 b=texture2D(tD1,vUb*vec2(180.)).rgb; diffuseColor.rgb*=.86+.3*b.r; }`;
  let mTanah, mJalan, mGedung, mPohon, mJauh, atlas;

  /* ---------- 2. pohon: kartu daun beratlas, dan gambar silang untuk yang jauh ---------- */
  const gambar = n => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = images[n]; });
  async function buatAtlas() {
    const [d, p] = await Promise.all([gambar('daun.webp'), gambar('palem.webp')]), c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), r = U.rng(31);
    const daun = (x, y, s, rot, k) => { g.save(); g.translate(x, y); g.rotate(rot); g.filter = k ? `brightness(${k})` : 'none'; if (d) g.drawImage(d, -s / 2, -s / 2, s, s); else { g.fillStyle = '#4c7a2e'; g.beginPath(); g.arc(0, 0, s * .42, 0, 7); g.fill(); } g.restore(); }, palem = (x, y, l, w, rot, k) => { g.save(); g.translate(x, y); g.rotate(rot); g.filter = k ? `brightness(${k})` : 'none'; if (p) g.drawImage(p, 0, -w / 2, l, w); else { g.fillStyle = '#5d8a35'; g.fillRect(0, -w * .2, l, w * .4); } g.restore(); };
    daun(128, 128, 250, 0); palem(256, 128, 256, 200, 0); g.filter = 'none'; g.fillStyle = '#5b4634'; g.fillRect(512, 0, 64, 256); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() < .5 ? '30,22,16' : '140,116,92'},.25)`; g.fillRect(512 + r() * 60, r() * 256, 2, 8 + r() * 26); }
    // gambar pohon utuh (peneduh, kelapa, pinus) untuk jarak jauh
    g.fillStyle = '#4e3d2e'; g.fillRect(120, 400, 14, 110); for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = Math.sqrt(r()), y = 352 + Math.sin(a) * q * 66; daun(127 + Math.cos(a) * q * 84, y, 74, r() * 6, .62 + (418 - y) / 210); }
    g.filter = 'none'; g.strokeStyle = '#6d5a45'; g.lineWidth = 9; g.beginPath(); g.moveTo(384, 511); g.quadraticCurveTo(376, 420, 386, 330); g.stroke(); for (let i = 0; i < 13; i++) palem(386, 330, 104, 46, i / 13 * 6.283 + .2, .75 + r() * .4);
    g.filter = 'none'; g.fillStyle = '#4a3626'; g.fillRect(635, 440, 10, 71); for (let j = 0; j < 7; j++) { const y = 470 - j * 32, w = 74 - j * 9.4; for (let i = 0; i < 9; i++) daun(640 + (i / 8 - .5) * 2 * w, y + Math.abs(i / 8 - .5) * 16, 40, r() * 6, .5 + j * .06); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function gKartu(L, batang) { // L: [cx,cy,cz, ux,uy,uz, vx,vy,vz, u0,v0,u1,v1, nx,ny,nz]
    const P = [], Nn = [], V = [], I = [], W_ = []; for (const k of L) { const a = P.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(k[0] + k[3] * s + k[6] * t, k[1] + k[4] * s + k[7] * t, k[2] + k[5] * s + k[8] * t); const nx = k[0] * .5 + k[3] * s * .5 + k[6] * t * .5, ny = k[13] + (k[4] * s + k[7] * t) * .6, nz = k[2] * .5 + k[5] * s * .5 + k[8] * t * .5, l = Math.hypot(nx, ny, nz) || 1; Nn.push(nx / l, ny / l, nz / l); V.push(s < 0 ? k[9] : k[11], t < 0 ? k[10] : k[12]); W_.push(1); } I.push(a, a + 1, a + 2, a, a + 2, a + 3); }
    if (batang) { const [r0, r1, h, bg] = batang, a = P.length / 3, m = 7; for (let j = 0; j <= 3; j++) for (let i = 0; i <= m; i++) { const q = i / m * 6.283, t = j / 3, r = lerp(r0, r1, t); P.push(Math.cos(q) * r + bg * t * t, h * t, Math.sin(q) * r); Nn.push(Math.cos(q), 0, Math.sin(q)); V.push(.502 + i / m * .058, .52 + t * .46); W_.push(0); } for (let j = 0; j < 3; j++) for (let i = 0; i < m; i++) { const e = a + j * (m + 1) + i; I.push(e, e + m + 1, e + 1, e + 1, e + m + 1, e + m + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); g.setAttribute('aW', new T.Float32BufferAttribute(W_, 1)); g.setIndex(I); return g;
  }
  const gPohon = B.gPohon = [], gSilang = []; B.mPohon = () => mPohon;
  function buatBentukPohon() {
    const r = U.rng(77), D = [0, .5, .25, 1], L = []; for (let i = 0; i < 22; i++) { const a = r() * 6.283, y = r(), q = Math.sqrt(r()) * (1.05 - Math.abs(y - .45) * .9), cx = Math.cos(a) * q * 2.3, cz = Math.sin(a) * q * 2.3, cy = 3.1 + y * 3.3, s = .95 + r() * .55, b = r() * 6.283, m = (r() - .5) * 1.5; L.push([cx, cy, cz, Math.cos(b) * s, Math.sin(m) * .3 * s, Math.sin(b) * s, -Math.sin(b) * Math.sin(m) * s, Math.cos(m) * s, Math.cos(b) * Math.sin(m) * s, ...D, 0, .45 + y * .6, 0]); }
    gPohon[0] = gKartu(L, [.24, .13, 4.2, .1]); const K = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + r() * .3, m = .35 - (i % 3) * .42, c = Math.cos(a), s = Math.sin(a), l = 1.55, dx = c * Math.cos(m), dz = s * Math.cos(m), dy = Math.sin(m); K.push([.55 + dx * l, 7.4 + dy * l - .12 * l, dz * l, dx * l, dy * l - .28, dz * l, -s * .62, .12, c * .62, .25, .5, .5, 1, 0, .8, 0]); } gPohon[1] = gKartu(K, [.17, .11, 7.4, .55]);
    const Q = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + j * .7, w = 1.75 - j * .25, y = 2.4 + j * 1.35; Q.push([Math.cos(a) * w * .5, y, Math.sin(a) * w * .5, -Math.sin(a) * w * .7, 0, Math.cos(a) * w * .7, Math.cos(a) * w * .62, -.42, Math.sin(a) * w * .62, ...D, 0, .55, 0]); } gPohon[2] = gKartu(Q, [.2, .06, 9.6, 0]);
    const S = (u0, w, h) => gKartu([[0, h / 2, 0, w, 0, 0, 0, h / 2, 0, u0, 0, u0 + .25, .5, 0, .7, 0], [0, h / 2, 0, 0, 0, w, 0, h / 2, 0, u0, 0, u0 + .25, .5, 0, .7, 0]]); gSilang[0] = S(0, 3.3, 7); gSilang[1] = S(.25, 3, 9); gSilang[2] = S(.5, 2.3, 10.8);
    mPohon = new T.MeshStandardMaterial({ map: atlas, alphaTest: .42, side: T.DoubleSide, roughness: .95 }); mPohon.onBeforeCompile = s => { s.uniforms.uWkt = uB.uWkt; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aW; uniform float uWkt;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ float f=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17; transformed.xz+=aW*position.y*.012*vec2(sin(uWkt*1.3+f+position.y),cos(uWkt*1.1+f)); }\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/faceDirection = [^;]*;/, 'faceDirection = 1.;')); }; mPohon.customProgramCacheKey = () => 'bogorPohon';
  }

  /* ---------- 3. mulai: dipanggil main.js setelah kampus berdiri ---------- */
  const geo = d => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(d.p, 3)); g.setAttribute('normal', new T.BufferAttribute(d.n, 4, true)); if (d.u) g.setAttribute('uv', new T.BufferAttribute(d.u, 2)); if (d.c) g.setAttribute('color', new T.BufferAttribute(d.c, 4, true)); if (d.b) g.setAttribute('aB', new T.BufferAttribute(d.b, 4)); g.setIndex(new T.BufferAttribute(d.i, 1)); return g; };
  const tex = (n, o) => new Promise(ok => new T.TextureLoader().load(images[n], t => { Object.assign(t, o || {}); t.needsUpdate = true; ok(t); }, undefined, () => ok(null)));
B.init=async function(scene){B.grup=new T.Group();scene.add(B.grup);
    const ul = { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 4 }; [uB.tD1.value, uB.tD2.value, atlas] = await Promise.all([tex('detail1.jpg', ul), tex('detail2.jpg', ul), buatAtlas()]); if (!uB.tD1.value) uB.tD1.value = uB.tD2.value = surface(4, 4, c => { c.fillStyle = '#808080'; c.fillRect(0, 0, 4, 4); });
    mTanah = bahan(F_TANAH, {}); mJalan = bahan(F_JALAN, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); mGedung = bahan(F_GEDUNG, {}); B.ground=mTanah;B.road=mJalan;buatBentukPohon();
B.siap=true;};
  /* ---------- 4. aliran ubin ---------- */
  let antre = 0, tSisir = 0, pusat = { e: 0, s: 0 }; Object.defineProperty(B, 'pusat', { get: () => pusat });
  const jarakUbin = (tx, ty, e, s) => Math.hypot(Math.max(tx * TS - e, 0, e - (tx + 1) * TS), Math.max(ty * TS - s, 0, s - (ty + 1) * TS));
  function sisir() {
    const P = A().player, c = A().cam, mo = P && !(c.mode === 'drone' && !B.on) ? P.pos : c.target, o = keKota(mo.x, mo.z); if (!B.on && mo.x > 700) { const g = keKota(0, 60); o.e = g.e; o.s = g.s; } pusat = o; const d0 = B.m.d, d1 = B.m.j, ct = Math.floor(o.e / TS), cs = Math.floor(o.s / TS), R = Math.ceil(d1 / TS) + 1, perlu = []; let r0 = d1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const tx = ct + i, ty = cs + j, d = jarakUbin(tx, ty, o.e, o.s); if (d > d1) continue; const k = tx + '_' + ty, u = B.ubin.get(k), lod = d < d0 ? 0 : 1; if (!u || (!u.g && !u.kosong)) r0 = Math.min(r0, d); if (!u) perlu.push([d, tx, ty, lod, k]); else if (!u.kosong && u.lod !== lod && !u.minta && (lod === 0 || d > d0 + 90)) perlu.push([d + 50, tx, ty, lod, k]); }
    for (const [k, u] of B.ubin) if (!u.minta && jarakUbin(u.tx, u.ty, o.e, o.s) > d1 + 260) { buang(u); B.ubin.delete(k); }
    perlu.sort((a, b) => a[0] - b[0]); B.kurang = perlu.length; const maks = B.m.p >= 2 ? 3 : 2; for (const [, tx, ty, lod, k] of perlu) { if (antre >= maks) break; let u = B.ubin.get(k); if (!u) B.ubin.set(k, u = { tx, ty, k }); if (u.minta) continue; u.minta = true; antre++; minta('petak', { tx, ty, lod, mutu: B.m.p }).then(m => { antre--; u.minta = false; if (m.kosong) { u.kosong = true; return; } if (B.ubin.get(k) !== u) return; pasang(u,m.d);B.error=false; }).catch(e => { antre--; u.minta = false; u.gagal = (u.gagal || 0) + 1; if (u.gagal > 3) {B.ubin.delete(k);B.error=true;} else setTimeout(() => B.ubin.get(k) === u && !u.g && B.ubin.delete(k), 2500); if (!B.galat) { B.galat = 1; console.warn('BOGOR ubin', k, e.message); } }); }
    uB.uPus.value.set(o.e, o.s); uB.uR.value = d1 + 120; uB.uR0.value = r0;
  }
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3(), _Y = new T.Vector3(0, 1, 0), _c = new T.Color();
  function buang(u) { if (!u.g) return; B.grup.remove(u.g); u.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry) o.geometry.dispose(); }); u.g = null; }
  function pasang(u, d) {
    const lama = u.g ? { g: u.g } : null; const g = new T.Group(); g.position.set((d.tx + .5) * TS, 0, (d.ty + .5) * TS);
    const tambah = (x, m, sh, rc, urut) => { if (!x) return; const me = new T.Mesh(geo(x), m); me.castShadow = sh; me.receiveShadow = rc; me.matrixAutoUpdate = true; if (urut) me.renderOrder = urut; g.add(me); return me; }, dkt = !d.lod;
    tambah(d.tanah, mTanah, false, dkt); tambah(d.jalan, mJalan, false, dkt, 1); tambah(d.gedung, mGedung, dkt, dkt);
    const plaza = d.tx===2 && d.ty===9;
    const openView = i => plaza && Math.abs(g.position.x+d.pohon[i]-1336)<23 && Math.abs(g.position.z+d.pohon[i+2]-4552)<33;
    for (let j = 0; j < 3; j++) { const L = []; for (let i = 0; i < d.pohon.length; i += 6) if (d.pohon[i + 5] === j && !openView(i)) L.push(i); if (!L.length) continue; const im = new T.InstancedMesh(dkt ? gPohon[j] : gSilang[j], mPohon, L.length); L.forEach((i, n) => { const F = d.pohon, s = F[i + 3]; im.setMatrixAt(n, _m.compose(_p.set(F[i], F[i + 1], F[i + 2]), _q.setFromAxisAngle(_Y, F[i + 4]), _s.set(s, s * (.9 + (i * 7 % 13) / 50), s))); const h = (i * 37 % 100) / 100; im.setColorAt(n, _c.setRGB(.78 + h * .4, .86 + h * .26, .62 + (1 - h) * .3)); }); im.castShadow = dkt && B.m.p >= 1; im.receiveShadow = dkt; im.computeBoundingSphere(); g.add(im); }
    Object.assign(u, { lod: d.lod, g, H: d.H, C: d.C, kotak: d.kotak, pol: d.pol, papan: d.papan, jp: d.jp, jd: d.jd, dk: d.dk, hash: null, jh: null }); B.grup.add(g); g.updateMatrixWorld(true); if (lama) { B.grup.remove(lama.g); lama.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry) o.geometry.dispose(); }); }
    B.versi = (B.versi || 0) + 1; if (d.dk && U.world.ground) U.world.ground.visible = false;
  }

  /* ---------- 5. tinggi tanah, jalan layang, dan tabrakan ---------- */
  const ubinDi = B.ubinDi = (e, s) => { const u = B.ubin.get(Math.floor(e / TS) + '_' + Math.floor(s / TS)); return u && u.H ? u : null; };
  function tepi(e, s) { let d = 1e9, dl = false; const Q = B.pol; for (let i = 0, n = Q.length, j = n - 1; i < n; j = i++) { const ax = Q[j][0], az = Q[j][1], bx = Q[i][0], bz = Q[i][1], vx = bx - ax, vz = bz - az, t = cl(((e - ax) * vx + (s - az) * vz) / (vx * vx + vz * vz || 1), 0, 1); d = Math.min(d, Math.hypot(e - ax - t * vx, s - az - t * vz)); if ((az > s) !== (bz > s) && e < (bx - ax) * (s - az) / (bz - az) + ax) dl = !dl; } return dl ? -d : d; }
  let RT = null, ekstra = []; B.kotakEkstra = () => { ekstra = (B.wisata?.kotak() || []).concat(B.wahana?.kotak() || [], B.krl?.kotak() || []); };
  function tanah(e, s, u) { let h = tanah0(e, s, u); RT = RT || B.rata || []; for (const p of RT) { if (p[5]) continue; const dx = e - p[0], dz = s - p[1], m = p[2] + p[3]; if (dx > m || dx < -m || dz > m || dz < -m) continue; const d = Math.hypot(dx, dz); if (d < m) h = lerp(p[4], h, hal((d - p[2]) / p[3])); } return h; }
  B.tanah = (e, s) => tanah(e, s, ubinDi(e, s));
  function tanah0(e, s, u) {
    if (!u) { const J = B.jauhH; if (!J) return 0; const fx = cl((e - J.x0) / J.st, 0, J.w - 1.001), fz = cl((s - J.y0) / J.st, 0, J.h - 1.001), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * J.w + i; return lerp(lerp(J.H[k], J.H[k + 1], a), lerp(J.H[k + J.w], J.H[k + J.w + 1], a), b); }
    const x = e - u.tx * TS, z = s - u.ty * TS, fx = cl(x / SEL, 0, 19.99999), fz = cl(z / SEL, 0, 19.99999), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * N + i, H = u.H; let h = a > b ? H[k] + a * (H[k + 1] - H[k]) + b * (H[k + N + 1] - H[k + 1]) : H[k] + b * (H[k + N] - H[k]) + a * (H[k + N + 1] - H[k + N]);
    if (u.dk) { const d = tepi(e, s); if (d < 65) h *= hal((d - 5) / 60); } return h;
  }
  const LEBAR = k => k <= 1 ? .13 : k === 2 ? .12 : k === 3 ? .11 : k === 4 ? .1 : k === 5 || k === 12 ? .09 : k === 6 ? .08 : .07;
  function hashJalan(u) { if (u.jh) return u.jh; const h = u.jh = new Map(), J = u.jp, D = u.jd, F = 25; for (let r = 0; r < J.length; r += 6) { const w = J[r + 2] / 2 + 2, a = J[r + 4], n = J[r + 5]; for (let i = a; i < a + n - 1; i++) { const x0 = Math.min(D[i * 4], D[i * 4 + 4]) - w, x1 = Math.max(D[i * 4], D[i * 4 + 4]) + w, z0 = Math.min(D[i * 4 + 2], D[i * 4 + 6]) - w, z1 = Math.max(D[i * 4 + 2], D[i * 4 + 6]) + w; for (let q = Math.floor((z0 + 250) / F); q <= Math.floor((z1 + 250) / F); q++) for (let p = Math.floor((x0 + 250) / F); p <= Math.floor((x1 + 250) / F); p++) { const k = q * 64 + p; let L = h.get(k); if (!L) h.set(k, L = []); L.push(r, i); } } } return h; }
  B.jalanDi = function (e, s, u, f) { u = u || ubinDi(e, s); if (!u || !u.jp) return; const x = e - (u.tx + .5) * TS, z = s - (u.ty + .5) * TS, L = hashJalan(u).get(Math.floor((z + 250) / 25) * 64 + Math.floor((x + 250) / 25)); if (!L) return; const J = u.jp, D = u.jd; for (let q = 0; q < L.length; q += 2) { const r = L[q], i = L[q + 1] * 4, ax = D[i], az = D[i + 2], vx = D[i + 4] - ax, vz = D[i + 6] - az, l2 = vx * vx + vz * vz || 1e-6, t = cl(((x - ax) * vx + (z - az) * vz) / l2, 0, 1), dx = x - ax - t * vx, dz = z - az - t * vz; f(r, i, t, Math.hypot(dx, dz), vx, vz, dx, dz, l2); } };
  B.acu = -1e9;
  B.tinggi = function (x, z) { // tinggi (satuan model) permukaan di titik model
    const o = keKota(x, z), u = ubinDi(o.e, o.s), h0 = tanah(o.e, o.s, u); let h = h0; if (u) { const P = A().player, dkt = P && Math.abs(P.pos.x - x) < 30 && Math.abs(P.pos.z - z) < 30, acu = dkt ? B.acu * SC + 1.4 : h0 + 1.2; B.jalanDi(o.e, o.s, u, (r, i, t, d) => { const k = u.jp[r], w = u.jp[r + 2] / 2, D = u.jd; if (d > w) { if (k >= 1 && k <= 4 && d < w + 1.6 && D[i + 3] < 1000 && D[i + 3] > w + 4.5) { const c = u.C[cl(Math.round((o.s - u.ty * TS) / SEL), 0, 20) * N + cl(Math.round((o.e - u.tx * TS) / SEL), 0, 20)]; if (c === 5 || c === 7) h = Math.max(h, h0 + LEBAR(k) + .13); } return; } if (D[i + 3] >= 1000 && D[i + 7] >= 1000) { const y = lerp(D[i + 1], D[i + 5], t); if (y <= acu) h = Math.max(h, y); } else h = Math.max(h, h0 + LEBAR(k)); }); } if (B.wisata?.aktif.size) { const w = B.wisata.tinggi(o.e, o.s); if (w !== null) h = Math.max(h, w); const d = B.wisata.dermaga(o.e, o.s); if (d !== null) h = Math.max(h, d); } if (B.krl) { const p = B.krl.lantai(o.e, o.s); if (p !== null) h = Math.max(h, p); } return h / SC;
  };
  function hashGedung(u) { if (u.hash) return u.hash; const h = u.hash = new Map(), F = 25, isi = (x0, z0, x1, z1, v) => { for (let q = Math.floor((z0 + 250) / F); q <= Math.floor((z1 + 250) / F); q++) for (let p = Math.floor((x0 + 250) / F); p <= Math.floor((x1 + 250) / F); p++) { const k = q * 64 + p; let L = h.get(k); if (!L) h.set(k, L = []); L.push(v); } }; const K = u.kotak; for (let i = 0; i < K.length; i += 7) { if (K[i + 6] < -.5) continue; const r = Math.hypot(K[i + 2], K[i + 3]) + 1; isi(K[i] - r, K[i + 1] - r, K[i] + r, K[i + 1] + r, i); } u.pol.forEach((p, j) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 1; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } isi(x0 - 1, z0 - 1, x1 + 1, z1 + 1, -1 - j); }); return h; }
  const gedungSekitar = (e, s, f) => { const tx = Math.floor(e / TS), ty = Math.floor(s / TS); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = B.ubin.get((tx + a) + '_' + (ty + b)); if (!u || !u.H) continue; const x = e - (u.tx + .5) * TS, z = s - (u.ty + .5) * TS; if (x < -262 || z < -262 || x > 262 || z > 262) continue; const L = hashGedung(u).get(Math.floor((z + 250) / 25) * 64 + Math.floor((x + 250) / 25)); if (L) f(u, x, z, L); } };
  /* dorong keluar dari gedung; mengembalikan true bila menyentuh */
  B.dorong = function (o, rad, atas) {
    let kena = false; for (let ulang = 0; ulang < 2; ulang++) gedungSekitar(o.e, o.s, (u, x0, z0, L) => { let x = o.e - (u.tx + .5) * TS, z = o.s - (u.ty + .5) * TS; const K = u.kotak; for (const v of L) {
      if (v >= 0) { if (atas > K[v + 6]) continue; const dx = x - K[v], dz = z - K[v + 1], tx = K[v + 4], tz = K[v + 5], a = dx * tx + dz * tz, b = dx * tz - dz * tx, hw = K[v + 2] + rad, hd = K[v + 3] + rad; if (Math.abs(a) >= hw || Math.abs(b) >= hd) continue; kena = true; const pa = hw - Math.abs(a), pb = hd - Math.abs(b); let na = a, nb = b; if (pa < pb) na = Math.sign(a || 1) * hw; else nb = Math.sign(b || 1) * hd; x = K[v] + tx * na + tz * nb; z = K[v + 1] + tz * na - tx * nb; }
      else { const p = u.pol[-1 - v]; if (atas > p[0]) continue; let d = 1e9, cx = 0, cz = 0, dl = false; const n = (p.length - 1) / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const ax = p[1 + j * 2], az = p[2 + j * 2], bx = p[1 + i * 2], bz = p[2 + i * 2], vx = bx - ax, vz = bz - az, t = cl(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1), qx = ax + t * vx, qz = az + t * vz, q = Math.hypot(x - qx, z - qz); if (q < d) { d = q; cx = qx; cz = qz; } if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) dl = !dl; } if (!dl && d >= rad) continue; kena = true; let nx = x - cx, nz = z - cz, l = Math.hypot(nx, nz) || 1; if (dl) { nx = -nx; nz = -nz; } x = cx + nx / l * (rad + .01); z = cz + nz / l * (rad + .01); }
    } o.e = x + (u.tx + .5) * TS; o.s = z + (u.ty + .5) * TS; });
    for (const K of ekstra) { const dx = o.e - K[0], dz = o.s - K[1]; if (Math.abs(dx) > 40 || Math.abs(dz) > 40 || atas > K[6]) continue; const tx = K[4], tz = K[5], a = dx * tx + dz * tz, b = dx * tz - dz * tx, hw = K[2] + rad, hd = K[3] + rad; if (Math.abs(a) >= hw || Math.abs(b) >= hd) continue; kena = true; let na = a, nb = b; if (hw - Math.abs(a) < hd - Math.abs(b)) na = Math.sign(a || 1) * hw; else nb = Math.sign(b || 1) * hd; o.e = K[0] + tx * na + tz * nb; o.s = K[1] + tz * na - tx * nb; } return kena;
  };
B.step=sisir;B.extra=v=>ekstra=v;B.inside=tepi;return B;})();