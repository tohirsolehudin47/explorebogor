'use strict';
const T=THREE,PI=Math.PI,TAU=2*PI,{sin,cos,abs,hypot,atan2}=Math,clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp;
const V=(...a)=>new T.Vector3(...a),base=new Map,variants=new Map;
const palette=['#21dc8e','#f54e40','#419afa','#ffc528','#df87ff'];
const node=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o};
const basic=color=>new T.MeshBasicMaterial({color}),lit=(color,extra)=>new T.MeshStandardMaterial({color,...extra});
function obj(p,g,m,x,y,z){let o=node(p,new T.Mesh(g,m),x,y,z);o.castShadow=o.receiveShadow=true;return o}
function box(p,w,h,d,m,x,y,z){return obj(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
function surface(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
function geoOf(key,paint='#168356'){
 if(!base.has(key)){
 let [n,s,blob]=MODELS[key],b=kembang(Uint8Array.from(atob(blob),c=>c.charCodeAt(0))),g=new T.BufferGeometry();
 let p=Float32Array.from(new Int16Array(b.buffer,0,n*3),v=>v/s),c=new Uint8Array(n*3),mask=[];
 for(let i=0;i<c.length;i+=3){
 if(b[i+9*n]===255&&b[i+9*n+1]===0&&b[i+9*n+2]===255)mask.push(i);
 for(let j=i;j<i+3;j++)c[j]=Math.round(b[j+9*n]**2/255)}
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(b.buffer,n*6,n*3),3,true));
 g.setAttribute('color',new T.BufferAttribute(c,3,true));let A=n>65535?Uint32Array:Uint16Array;
 g.setIndex(new T.BufferAttribute(new A(b.buffer,n*12,(b.byteLength-n*12)/A.BYTES_PER_ELEMENT),1));g.computeBoundingBox();base.set(key,{g,mask});
 }
 let {g,mask}=base.get(key);if(!mask.length)return g;
 let name=key+paint;if(variants.has(name))return variants.get(name);
 let out=new T.BufferGeometry();out.setIndex(g.index);for(let k in g.attributes)out.setAttribute(k,g.attributes[k]);
 let attr=g.attributes.color.clone(),c=new T.Color(paint);for(let i of mask)attr.setXYZ(i/3,c.r,c.g,c.b);
 out.setAttribute('color',attr);variants.set(name,out);return out
}
const vertexMat=lit(0xffffff,{vertexColors:true,side:T.DoubleSide}),paintMat=lit(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.32,metalness:.12});
const contact=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.68,map:surface(64,64,g=>{let r=g.createRadialGradient(32,32,5,32,32,32);r.addColorStop(0,'#030817');r.addColorStop(1,'#03081700');g.fillStyle=r;g.fillRect(0,0,64,64)})});
const signMat=new T.MeshBasicMaterial({map:surface(256,64,g=>{g.fillStyle='#0b2932';g.fillRect(0,0,256,64);g.fillStyle='#ffdf60';g.font='900 36px Arial';g.textAlign='center';g.fillText('BOGOR • 02',128,44)})});
const shared=new Map;
function actor(mode,c){
 const k=mode+'_'+c;
 if(shared.has(k))return shared.get(k).clone();
 let p=new T.Group(),bus=mode===2,rail=mode===3,car=mode===4,foot=mode===1;
 if(foot){
 const mat=vertexMat.clone();mat.onBeforeCompile=s=>{
 s.uniforms.stride={value:0};s.uniforms.swing={value:0};
 s.vertexShader='uniform float stride;uniform float swing;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat walk=sin(stride)*swing*sign(position.x); float leg=max(.895-position.y,0.); transformed.z+=walk*.63*leg; transformed.y+=leg*walk*walk*.17+.021*abs(walk); if(abs(position.x)>.214&&position.y>.88&&position.y<1.49) transformed.z-=walk*max(1.41-position.y,0.)*.6;');
 mat.userData.uniforms=s.uniforms
 };
 obj(p,geoOf('player'),mat);
 }else if(rail){
 if(MODELS.train){
 let train=obj(p,geoOf('train'),paintMat);train.rotation.y=PI/2
 }else{
 const white=lit(0xe2e6df),dark=lit(0x263647),red=lit(0xe92733);
 box(p,2.95,3.3,18,white,0,2.16,0);box(p,3,1.16,18.04,dark,0,2.72,0);box(p,3,.38,18.1,red,0,1.92,0);
 for(let i=-8;i<=8;i+=2)box(p,3.04,2.95,.35,white,0,2,i);
 for(let i of [-6,6])box(p,2.6,.7,2.7,dark,0,.42,i);}
 }else{
 let body=node(p,new T.Group());body.rotation.y=-PI/2;
 obj(body,geoOf(bus?'bus':car?'car':'angkot',bus?'#287ac6':palette[c]),paintMat);
 for(let k of [-1,1])for(let j of [-1,1]){
 let w=obj(body,geoOf('wheel'),vertexMat,k*(bus?3.45:car?1.46:1.175),bus?.445:.29,j*(bus?1.07:car?.88:.68));w.name='wheel';if(bus)w.scale.setScalar(1.55)}
 if(!bus&&!car){let sign=obj(p,new T.PlaneGeometry(1.18,.265),signMat,0,1.43,-1.984);sign.rotation.y=PI}
 }
 let spot=node(p,new T.Mesh(new T.PlaneGeometry(foot?1.6:rail?5:bus?4:3.6,foot?1.3:rail?22:bus?14:6),contact),0,.048,0);spot.rotation.x=-PI/2;
 if(!foot)shared.set(k,p);return p
}
function pose(o,h,dt){
 o.position.set(h.x,h.y,h.z);o.rotation.set(h.pitch||0,h.a,h.roll||0,'YXZ');
 if(h.mode===1){
 const u=o.children[0].material.userData.uniforms;
 if(u){u.swing.value=clamp(abs(h.v)/2.3,0,1);u.stride.value+=dt*(5+abs(h.v)*.95)}
 }else for(let w of o.children[0].children)if(w.name==='wheel')w.rotation.z-=dt*h.v/.29
}
function removeActor(p){if(!p)return;if(p.children[0]?.material?.userData.uniforms)p.children[0].material.dispose();p.removeFromParent()}
async function campus(scene){
 let root=node(scene,new T.Group()),theta=18.77*PI/180,groups=DATA.camp.items,extras=[];
 let mat=lit(0xffffff,{side:T.DoubleSide,alphaTest:.4});
 let g=obj(root,new T.PlaneGeometry(1640*.187,2690*.187),mat,22.21,.085,-51.32);g.rotation.set(-PI/2,-theta,0,'YXZ');g.castShadow=false;
 let tex=new T.TextureLoader().load(images['uika.webp']);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;mat.map=tex;
 await new Promise((ok,no)=>{let e=document.createElement('script');e.src='art/campus.js';e.onload=ok;e.onerror=no;document.head.append(e)});
 for(let a of groups){
 let id=a.id==='gerbang'?'gerbang':'site_'+a.id;if(!MODELS[id])continue;
 let geom=geoOf(id),o=obj(root,geom,vertexMat,a.x,.1,a.y);
 o.rotation.y=-theta;if(id!=='gerbang')o.scale.setScalar(1.1);
 if(!/gerbang|gate|rth|basket|ecopark|lounge/.test(id)){
 let bb=geom.boundingBox,center=bb.getCenter(V()).multiplyScalar(1.1).applyAxisAngle(V(0,1,0),-theta).add(o.position),size=bb.getSize(V());
 extras.push([center.x,center.z,size.x*.39,size.z*.39,cos(theta),sin(theta),a.h])
 }
 if(id==='gerbang'||id==='site_masjid')await new Promise(ok=>setTimeout(ok,1))
 }
 for(let [x,z,s]of DATA.camp.trees){let t=obj(root,Terrain.gPohon[0],Terrain.mPohon(),x,0,z);t.scale.setScalar(s*.69)}
 extras.push([1368,4592,8,8,1,0,500]);Terrain.extra(extras);
 return root
}
function makeSky(scene){
 let uniforms={sun:{value:V(.4,.26,.8).normalize()},haze:{value:new T.Color(0xcbe3f2)},top:{value:new T.Color(0x398cdb)},time:{value:0},night:{value:0}};
 let m=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 ray;uniform vec3 sun,haze,top;uniform float time,night;\n'+
 'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}\n'+
 'void main(){vec3 d=normalize(ray);float up=max(.001,d.y),s=max(0.,dot(d,sun));vec3 c=mix(haze,top,smoothstep(0.,.68,up));float mu=dot(d,sun),g=.77;float phaseR=.05968*(1.+mu*mu),phaseM=.07958*(1.-g*g)/pow(max(.001,1.+g*g-2.*g*mu),1.5);vec3 beta=vec3(.0058,.0135,.0331);vec3 air=1.-exp(-beta*(6./(.23+up)));c+=(1.-night)*(air*phaseR*1.28+vec3(1.,.77,.56)*phaseM*.068);vec2 uv=d.xz/(up+.09)*1.7+vec2(time*.01,0.);float n=noise(uv)*.53+noise(uv*2.6)*.25+noise(uv*5.4)*.14+noise(uv*14.)*.08;c=mix(c,mix(vec3(.99,.95,.91),vec3(.081,.097,.14),night),smoothstep(.45,.73,n)*smoothstep(.02,.21,up)*.8);c+=vec3(1.,.76,.41)*(pow(s,11.)*.38+pow(s,350.)*1.6+step(.9994,s)*2.)*(1.-night*.87);c+=night*step(.9982,hash(floor(uv*130.)))*smoothstep(.12,.6,up)*.55;float h=.032+noise(d.xz*4.)*.061+noise(d.xz*27.)*.021+noise(d.xz*80.)*.005;c=mix(c,haze*vec3(.54,.68,.78),1.-smoothstep(h-.002,h+.002,d.y));c=mix(haze,c,smoothstep(.0,.085,d.y));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'});
 let sky=node(scene,new T.Mesh(new T.SphereGeometry(750,42,22),m));sky.renderOrder=-100;return {sky,u:uniforms}
}
