'use strict';
// Local three.js r159. Load only the selected character and nearby areas.
const Explore = (() => {
 const loader = new ExploreGLTF.GLTFLoader(), cache = new Map(), landmarks = [];
 const home = [-14680.316,1840.062], base = [-4130,-2320];
 let selected = localStorage.getItem('explore-person') === 'female' ? 'female' : 'male';
 let player, mixer, clips, action, wide=false, light=localStorage.getItem('explore-map')!=='dark';
 let driving, flight=null, model=null, altitude=0, airspeed=0, soaring=0;
 function get(name) {
  if(!cache.has(name)) cache.set(name,loader.loadAsync('art/'+name+'.glb').catch(err=>{cache.delete(name);throw err}));
  return cache.get(name)
 }
 function select(id) {
  selected=id;
  localStorage.setItem('explore-person',id);
  for(const b of document.querySelectorAll('[data-person]')) b.setAttribute('aria-pressed',b.dataset.person===id)
 }
 async function load() {
  const id=selected;
  if(!driving) {
   const response=await fetch('drive.wasm');
   if(!response.ok) throw Error('drive.wasm tidak ditemukan. Unggah semua berkas WebGL ke hosting HTTP.');
   driving=(await WebAssembly.instantiate(await response.arrayBuffer())).instance.exports
  }
  const [body,moves]=await Promise.all(id==='female'?[get('mbak-bergo')]:[get('pemuda-detail'),get('Gerak')]);
  if(id!==selected)return;
  player=body.scene;
  player.traverse(o=>{
   if(!o.isMesh)return;
   o.frustumCulled=false;o.castShadow=true;
   if(!o.userData.ink){
    const m=o.material;
    o.material=new THREE.MeshToonMaterial({map:m.map,color:m.color,side:m.side,transparent:m.transparent,alphaTest:m.alphaTest,vertexColors:m.vertexColors});
    if(/Clothes|Robe|Hijab/i.test(m.name))Visual.cloth(o.material);
    o.userData.ink=true
   }
  });
  Visual.outfit(player,id==='female');
  mixer=new THREE.AnimationMixer(player);
  clips={};action=null;
  for(const clip of (moves||body).animations)if(['Idle','Walk','Run','Jump'].includes(clip.name)){
   const clean=clip.clone();
   clean.tracks=clean.tracks.filter(t=>!t.name.includes('morphTargetInfluences')||player.getObjectByName(t.name.split('.')[0])?.morphTargetInfluences);
   clips[clip.name]=mixer.clipAction(clean)
  }
 }
 function poseCharacter(o,h,dt,jump) {
  if(o!==player)return false;
  o.position.set(h.x,h.y,h.z);o.rotation.y=h.a;
  const next=clips[jump>.12?'Jump':Math.abs(h.v)>6?'Run':Math.abs(h.v)>.2?'Walk':'Idle']||clips.Idle;
  if(next!==action){action?.fadeOut(.16);next.reset().fadeIn(.16).play();action=next}
  mixer.update(dt);const pack=player.userData.pack;if(pack)pack.rotation.z=clamp(h.v*.004,-.04,.04)*sin(clockTime*9);return true
 }
 function mapSize(){wide=!wide;document.body.classList.toggle('wide',wide);document.querySelector('#expand').setAttribute('aria-pressed',wide)}
 function theme(){light=!light;localStorage.setItem('explore-map',light?'light':'dark')}
 const planes=['Boeing','Raptor','Sukhoi'];
 const labels=['Boeing 737','F-11 Raptor','Sukhoi'];
 // Only build the visible runway segments. Rebuild when terrain tiles arrive.
 let runway,runwayKey='';
 function updateRunway(scene,B,h){
  const x=-4250,z=-2220,dx=Math.sin(2.804),dz=Math.cos(2.804);
  const along=(h.x-x)*dx+(h.z-z)*dz,across=(h.x-x)*dz-(h.z-z)*dx;
  if(Math.abs(across)>630||along< -580||along>1500){
   if(runway)runway.visible=false;return
  }
  if(runway)runway.visible=true;
  const key=Array.from(B.ubin.keys()).filter(k=>B.ubin.get(k)?.H).sort().join(',');
  if(runway&&key===runwayKey)return;
  runwayKey=key;
  const verts=[],colors=[],slate=new THREE.Color(0x48505a),white=new THREE.Color(0xfff9df);
  const pt=(u,v)=>{
   const a=x+u*dz+v*dx,b=z-u*dx+v*dz;
   return B.ubinDi(a,b)?[a,B.tinggi(a,b)+.11,b]:null
  };
  const edges=[-17,-16.6,-.27,.27,16.6,17];
  let row;
  for(let v=-60;v<=1000;v+=5){
   const next=edges.map(u=>pt(u,v));
   if(row)for(let i=0;i<5;i++){
    const a=row[i],b=row[i+1],c=next[i],d=next[i+1];if(!(a&&b&&c&&d))continue;
    const ink=i===0||i===4||i===2&&v%30>=15||v===-50||v===990?white:slate;
    verts.push(...a,...b,...c,...c,...b,...d);
    for(let j=0;j<6;j++)colors.push(ink.r,ink.g,ink.b)
   }
   row=next
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  if(!runway){
   runway=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
   runway.receiveShadow=true;scene.add(runway)
  }else{runway.geometry.dispose();runway.geometry=geo}
 }
 function sign(root,txt,y,w,h,depth,color){
  const c=document.createElement('canvas');c.width=2048;c.height=128;
  const g=c.getContext('2d');g.fillStyle=color;g.font='bold 102px Arial';g.textAlign='center';g.textBaseline='middle';g.font='bold 102px Arial';g.scale(1910/g.measureText(txt).width,1);g.fillText(txt,1024*g.measureText(txt).width/1910,68);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
  for(const side of [1,-1]){const tag=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);tag.position.set(0,y,depth*side);if(side<0)tag.rotation.y=Math.PI;root.add(tag)}
 }
 function plazaHeight(x,z,ground){
  const root=landmarks[2],depth=Math.abs(x-1322),along=Math.abs(z-4552);
  if(!root||!root.visible||depth>4||along>29)return ground;
  if(Math.hypot(depth,along-25)<3.86)return Math.max(ground,root.position.y+.575);
  const edge=Math.min(2.4-depth,22.5-along);
  return edge<0?ground:Math.max(ground,root.position.y+.06+.15*Math.min(3,1+Math.floor(edge/.19)))
 }
 function solid(x,z,rad){
  if(Math.abs(x-1322)<4.5&&Math.abs(Math.abs(z-4552)-25)<4.5){
   for(let i=0;i<8;i++)if(Math.hypot(x-1322+2.65*Math.sin(i*Math.PI/4),Math.abs(z-4552)-25-2.65*Math.cos(i*Math.PI/4))<.31+rad)return true
  }
  if(Math.abs(x-1322)<2&&Math.abs(z-4552)<22)for(let i=0;i<10;i++)if(Math.hypot(x-1322,z-4552-(i-4.5)*4.45)<.72+rad)return true;
  return Math.abs(x+7264)<7.7+rad&&Math.abs(z-335+(x+7264)*.122)<.81+rad
 }
 async function nearby(scene,B,h) {
  updateRunway(scene,B,h);
  if(landmarks[1])for(const g of landmarks[1].children)g.visible=g.name!=='air'+flight;
  for(const [index,[x,z]] of [home,base,[1322,4552],[-7264,335]].entries()){
   const close=Math.hypot(h.x-x,h.z-z)<470;
   if(!close||!B.ubinDi(x,z)){if(landmarks[index])landmarks[index].visible=false;continue}
   if(landmarks[index]){landmarks[index].visible=true;continue}
   const root=landmarks[index]=new THREE.Group();root.position.set(x,B.tinggi(x,z),z);scene.add(root);
   const place=async(name,dx,dz,angle=0)=>{
    const g=(await get(name)).scene.clone(true);
    g.position.set(dx,B.tinggi(x+dx,z+dz)-root.position.y+.06,dz);g.rotation.y=angle;
    g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
    root.add(g);return g
   };
   if(index===2){
    const gate=await place('Salapan',0,0,-Math.PI/2);
    // Extend the footing into the hillside without blocking any of the nine openings.
    const stone=new THREE.MeshStandardMaterial({color:0xcab99f,roughness:.94});
    for(const i of [-1,0,1]){
     const geom=i?new THREE.CylinderGeometry(3.91,3.96,3.2,32):new THREE.BoxGeometry(44.96,3.2,4.76);
     const footing=new THREE.Mesh(geom,stone);
     footing.position.set(25*i,-1.58,0);footing.receiveShadow=true;footing.castShadow=true;gate.add(footing)
    }
    Visual.bake(gate,2);
    sign(gate,'DI NU KIWARI NGANCIK NU BIHARI, SEJA AYEUNA SAMPEUREUN JAGA',10.09,39,1,.83,'#233540')
   }else if(index===3){
    const gate=await place('Dramaga',0,0,.122);
    Visual.bake(gate,3);
    sign(gate,'IPB UNIVERSITY',1.97,12.7,1.37,.655,'#ffffff');
    sign(gate,'KAMPUS DRAMAGA',1,11,.76,.655,'#ffd679')
   }else if(!index){await Promise.all([place('RumahTohir',0,0,-Math.PI/2),place('warung-bu-tini',14,0)])}
   else {
    for(let i=0;i<3;i++){
     const g=await place(planes[i],(i-1)*39,0,-Math.PI/2);g.name='air'+i;g.visible=flight!==i
    }
   }
  }
 }
 async function fly(idx) {
  const res=await get(planes[idx]);flight=idx;model=res.scene;
  altitude=airspeed=soaring=0;return model
 }
 function land(){flight=null;model=null;altitude=airspeed=soaring=0}
 function flyStep(h,B,dt,gas,brake,steer,up,down) {
  const large=flight===0,limit=large?95:150;
  airspeed=Math.max(0,Math.min(limit,airspeed+(gas?21:brake?-34:-.8)*dt));
  const target=(up?1:down?-1:0)*(large?16:32);
  soaring+=(target-soaring)*Math.min(1,dt*3);
  if(airspeed<24)soaring=Math.min(soaring,-8);
  altitude=Math.max(0,Math.min(165,altitude+soaring*dt));
  h.a-=steer*dt*Math.min(1,airspeed*.1)*(large?.59:1.15);
  const x=h.x+Math.sin(h.a)*airspeed*dt,z=h.z+Math.cos(h.a)*airspeed*dt;
  if(B.ubinDi(x,z)){h.x=x;h.z=z}else airspeed=0;
  h.v=airspeed;h.y=B.tinggi(h.x,h.z)+altitude+.12;
  h.pitch=altitude>0?-Math.atan2(soaring,Math.max(25,airspeed)):0;
  h.roll+=((altitude>1?steer*.46:0)-h.roll)*dt*3
 }
 function posePlane(h) {
  model.position.set(h.x,h.y,h.z);
  model.rotation.set(h.pitch,h.a,h.roll,'YXZ');model.rotateY(-Math.PI/2)
 }
 return {solid,plazaHeight,select,load,poseCharacter,mapSize,theme,nearby,fly,land,flyStep,posePlane,labels,home,base,
  get selected(){return selected},get player(){return player},get light(){return light},get wide(){return wide},
  get drive(){return driving},get aircraft(){return flight},get altitude(){return altitude}}
})();
