'use strict';
// Procedural accessories, woven cloth, light maps and a small crowd with articulated limbs.
const Visual=(()=>{
 const tex=(n,fn)=>{
  const c=document.createElement('canvas');c.width=c.height=n;fn(c.getContext('2d'),n);
  let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t
 };
 const weave=tex(128,(g,n)=>{
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   g.fillStyle='rgb('+(128+26*sin(x*PI/4))+','+(128+23*cos(y*PI/4))+',251)';g.fillRect(x,y,1,1)
  }
 });
 const trim=tex(128,(g,n)=>{
  g.fillStyle='#195958';g.fillRect(0,0,n,n);g.translate(64,64);g.rotate(PI/4);
  for(const [r,c]of [[43,'#d59037'],[35,'#f9c454'],[27,'#224b4c'],[14,'#f0ca72']]){g.fillStyle=c;g.fillRect(-r,-r,r*2,r*2)}
 });trim.colorSpace=T.SRGBColorSpace;trim.repeat.set(7,3);
 const relief=tex(128,(g,n)=>{for(let i=0;i<n;i++){g.fillStyle='rgb('+Math.round(120+85*sin(i*TAU/8))+',0,0)';g.fillRect(i,0,1,n)}});
 function cloth(m){
  m.normalMap=weave;m.normalScale=new T.Vector2(.34,.34);m.displacementMap=relief;m.displacementScale=.0015;m.displacementBias=-.0007;
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 clothEye;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nclothEye=-mvPosition.xyz;');
   shader.fragmentShader='varying vec3 clothEye;\nuniform sampler2D fiberHeight;\n'+shader.fragmentShader.replace('#include <map_fragment>','#ifdef USE_MAP\nvec2 offset=normalize(clothEye).xy*(texture2D(fiberHeight,vMapUv).r-.5)*.0015;diffuseColor*=texture2D(map,vMapUv+offset);\n#endif');
   shader.uniforms.fiberHeight={value:relief}
  };
 }
 function outfit(player,female){
  if(player.userData.pack)return;
  const bone=player.getObjectByName('Spine2');if(!bone)return;
  const pack=new T.Group();pack.name='Tas penjelajah';bone.add(pack);
  const leather=lit(female?0x643b2f:0x284357,{roughness:.75,normalMap:weave});
  const pocket=lit(0xffffff,{map:trim,normalMap:weave});
  const body=obj(pack,new T.SphereGeometry(1,24,18),leather,0,0,0);
  body.scale.set(.169,.209,.094);
  const pouch=obj(pack,new T.SphereGeometry(1,20,14),pocket,0,-.051,-.064);
  pouch.scale.set(.138,.093,.048);
  for(const side of [-1,1]){
   let curve=new T.CatmullRomCurve3([V(.1*side,.15,-.01),V(.123*side,.24,.115),V(.124*side,.12,.234),V(.109*side,-.13,.22),V(side*.136,-.125,.033)]);
   obj(pack,new T.TubeGeometry(curve,24,.017,8,false),leather,0,0,0)
  }
  pack.position.set(0,-.041,female?-.178:-.16);
  player.userData.pack=pack
 }
 // Bake a static sky-visibility field per vertex below the cornice and around the bases.
 function bake(root,id){
  root.traverse(o=>{
   if(!o.isMesh||o.geometry.attributes.color)return;
   const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,c=new Float32Array(p.count*3);
   for(let i=0;i<p.count;i++){
    const y=p.getY(i),x=p.getX(i);
    const shade=.17*Math.exp(-Math.abs(y)*1.35)+(id===2?.19*Math.exp(-Math.abs(y-9.25)*1.7)*Math.max(0,1-Math.abs(x)*.025):0);
    const sky=.95+.05*n.getY(i)-shade;
    c.set([sky+.03,sky,sky-.03],3*i)
   }
   g.setAttribute('color',new T.BufferAttribute(c,3));
   o.material.vertexColors=true;o.material.needsUpdate=true
  })
 }
 let group,dust,frame=0,agents=[],gpu=[],paint=[],tracks=[],sheet;
 function setup(scene){
  group=new T.Group();scene.add(group);
  const shape=new T.CapsuleGeometry(.5,.85,4,7),sp=new T.SphereGeometry(.5,10,8);
  const skin=[0xa46951,0xc38b6d,0xdeac87],tops=[0x669ca5,0xd5634a,0x5c677e,0xd99837,0x369783,0xf3e2cb];
  for(let k=0;k<3;k++){
   const mesh=new T.InstancedMesh(k===2?sp:shape,lit(0xffffff,{roughness:.91}),26*6);mesh.frustumCulled=false;mesh.castShadow=true;mesh.count=0;gpu.push(mesh);group.add(mesh)
  }
  for(let i=0;i<26;i++){
   const a={side:i%2?1:-1,offset:0,speed:1.05+(i*13%11)/23,step:i*.6,size:.9+(i*7%13)/55};
   agents.push(a);paint.push([new T.Color(tops[i%6]),new T.Color(skin[i%3]),new T.Color(i%2?0x29354a:0x493e41),new T.Color(i%4?0x2a1f20:tops[(i+1)%6])])
  }
  sheet=tex(256,g=>{
   for(let i=0;i<4;i++){
    let x=i*64+32;const grad=g.createRadialGradient(x,128,0,x,128,29);
    grad.addColorStop(0,'#fff');grad.addColorStop(.4,'#fffeef85');grad.addColorStop(1,'#ffc89100');
    g.fillStyle=grad;g.beginPath();g.arc(x,128,28,0,TAU);g.fill();
    g.fillStyle='#fff7';for(let j=0;j<10;j++){g.beginPath();g.arc(x+cos(j*2+i)*j*2,128+sin(j*2+i)*j*2,2,0,TAU);g.fill()}
   }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(48*3),3));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{sheet:{value:sheet},f:{value:0}},vertexShader:
   'void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(62./max(1.,-p.z),1.,18.);}',
   fragmentShader:'uniform sampler2D sheet;uniform float f;void main(){vec4 s=texture2D(sheet,vec2((gl_PointCoord.x+f)*.25,.375+.25*gl_PointCoord.y));if(s.a<.08)discard;gl_FragColor=vec4(1.,.86,.61,s.a*.4);}'});
  dust=new T.Points(geo,mat);dust.frustumCulled=false;scene.add(dust)
 }
 const part=new T.Object3D();
 function step(dt){
  if(!group)setup(scene);
  const city=quality===2?26:quality===1?13:4;
  for(const m of gpu)m.count=0;
  let near=nearestFast.d||0;
  for(let i=0;i<city;i++){
   const a=agents[i];
   if(!a.r||a.r!==route||Math.abs(a.d-near)>115){a.r=route;a.d=near+(i*31%143)-65}
   const flow=i%3?1:-1;
   let slow=1;
   for(let j=0;j<i;j++)if(agents[j].side===a.side&&Math.abs(agents[j].d-a.d)<1.5)slow=.42;
   a.d+=a.speed*dt*flow*slow;a.step+=dt*5.1*slow;
   const p=at(route,(a.d+route.l)%route.l),k=a.side*(5.9+(i%3)*.43),x=p.x+cos(p.a)*k,z=p.z-sin(p.a)*k;
   if(!B.ubinDi(x,z)||hypot(x-hero.x,z-hero.z)>96)continue;
   let y=B.tinggi(x,z),ang=p.a+(flow<0?PI:0),q=a.size,walk=sin(a.step)*.47;
   const put=(id,col,l,h,d,w,len,b,rx=0)=>{
    let m=gpu[id],j=m.count++;part.position.set(x+(cos(ang)*l+sin(ang)*d)*q,y+(h+.02*abs(walk))*q,z+(cos(ang)*d-sin(ang)*l)*q);
    part.rotation.set(rx,ang,0,'YXZ');part.scale.set(w*q,len*q,b*q);part.updateMatrix();m.setMatrixAt(j,part.matrix);m.setColorAt(j,paint[i][col])
   };
   put(0,0,0,1.118,0,.409,.397,.292);put(2,1,0,1.579,0,.26,.314,.268);put(2,3,0,1.647,-.047,.29,.27,.28);
   for(let l of [-1,1]){
    let r=l*walk;
    put(1,2,.109*l,.604,-sin(r)*.21,.167,.284,.169,r);
    put(1,2,.109*l,.226,-sin(r)*.584,.136,.256,.15,r-.065);
    put(0,0,.245*l,1.104,sin(r)*.24,.134,.334,.145,-r)
   }
  }
  gpu.forEach(m=>{m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true});
  dust.visible=quality>0&&!rain&&hero.mode===0&&abs(hero.v)>7;
  if(dust.visible){
   let a=dust.geometry.attributes.position;dust.material.uniforms.f.value=Math.floor(clockTime*7)%4;
   for(let i=0;i<a.count;i++){
    let age=(clockTime*1.35+i*.618)%1,d=1.86+age*abs(hero.v)*.73,l=(i%2?1:-1)*(.7+age*.58)+.14*sin(i);
    a.setXYZ(i,hero.x-l*cos(hero.a)-d*sin(hero.a),hero.y+.11+age*age*.79,hero.z+l*sin(hero.a)-d*cos(hero.a))
   }a.needsUpdate=true
  }
 }
 return {step,outfit,cloth,bake}
})();
