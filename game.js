'use strict';
const $=id=>document.getElementById(id),B=Terrain,web=location.protocol.startsWith('http'),ctrl=new Set(),hero={x:-100.9,z:142.7,a:1.26,v:0,y:.17,mode:0,color:0,score:0,name:''};
let multiplayer=false,started=false,active=false,session=0,bootPromise,choice=0,route=DATA.routes[0],checkpoint=55,previous=0,trip=0,clock=0,rain=false,camMode=0,quality=innerWidth<900?0:1,
 drawComic,renderer,scene,cam,world,hemi,sun,sky,rings=[],statue,spot,person,me,rainMesh,clockTime=0,rideSpeed=1,selected=0,look=0,tilt=0,held=0,drag,toastTimer,hudTime=0,scanTime=0,prev=0,jump=0,lift=0,sfx=false,audio,engine,volume,blockTimer=0,delay=0;
const compass=new T.Vector3(),mapImage=new Image(),touch=matchMedia('(pointer:coarse)').matches;
const safeName=s=>s.replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,16);
const code=x=>x.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12);
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
for(let b of document.querySelectorAll('button[data-icon]'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon));
const get=k=>{try{return localStorage.getItem('ab-'+k)}catch{return null}},save=(k,v)=>{try{localStorage.setItem('ab-'+k,v)}catch{}};
$('nick').value=get('name')||'';
$('room').value=code(new URLSearchParams(location.search).get('ruang')||'BOGOR');
$('room').oninput=()=>{$('room').value=code($('room').value)};
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2900)}
function swatch(index){
 hero.color=index;for(let [i,b]of Array.from($('swatches').children).entries())b.setAttribute('aria-pressed',i===index)
}
for(let [i,c]of palette.entries()){
 let b=document.createElement('button');b.type='button';b.style.setProperty('--c',c);b.setAttribute('aria-label',['Hijau','Merah','Biru','Kuning','Ungu'][i]);b.onclick=()=>swatch(i);$('swatches').append(b)
}
swatch(clamp(+get('color')||0,0,4));
function mode(multi){
 if(multi&&!web){show('local');return}
 multiplayer=multi;$('multi').setAttribute('aria-pressed',multi);$('soloBtn').setAttribute('aria-pressed',!multi);$('roomField').hidden=!multi;
 $('copy').hidden=!multi
}
Explore.select(Explore.selected);
for (const b of document.querySelectorAll('[data-person]')) b.onclick=()=>Explore.select(b.dataset.person);
mode(multiplayer);$('multi').onclick=()=>mode(true);$('soloBtn').onclick=()=>mode(false);
function roomCode(){
 let r=code($('room').value);if(r.length<2){$('room').focus();toast('Masukkan 2–12 huruf atau angka untuk kode ruang.');return ''}return r
}
async function invite(){
 let room=net.room||roomCode();if(!room)return;
 let url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('ruang',room);
 try{await navigator.clipboard.writeText(url.href);if($('panel').open)$('panel').close();toast('Tautan ruang '+room+' disalin')}catch{prompt('Salin tautan ruang',url.href)}
}
$('copy').onclick=invite;
// Local tracks stay on this device. No uploads, analytics or third-party streams.
const music=new Audio();music.loop=true;music.volume=.21;
let personalSong='',playing='',playlist=[],songIndex=0;
function clearSongs(){
 music.pause();
 if(personalSong)URL.revokeObjectURL(personalSong);
 personalSong='';playlist=[];songIndex=0;music.loop=true
}
function nextSong(first=false){
 if(!playlist.length)return;
 if(personalSong)URL.revokeObjectURL(personalSong);
 songIndex=first?0:(songIndex+1)%playlist.length;
 const file=playlist[songIndex];personalSong=URL.createObjectURL(file);
 music.loop=false;
 if(!sfx&&first)audioToggle();else soundtrack();
 toast('♫ '+file.name.replace(/\.[^.]+$/,''));
 if(panel.open)show('menu')
}
music.onended=()=>{if(sfx)nextSong()};
function soundtrack(){
 if(!sfx){music.pause();return}
 const file=personalSong||('art/'+(!started?'Lobi':hero.mode===1&&Explore.aircraft===null?'Jelajah':'Jalan')+'.mp3');
 if(playing!==file){music.src=file;playing=file}
 music.play().catch(()=>{})
}
$('song').onchange=e=>{
 const files=Array.from(e.target.files);if(!files.length)return;
 clearSongs();playlist=files;nextSong(true)
};
function audioToggle(){
 if(!audio){
 try{audio=new AudioContext();engine=audio.createOscillator();engine.type='triangle';volume=audio.createGain();volume.gain.value=0;engine.connect(volume).connect(audio.destination);engine.start()}catch{toast('Audio tidak didukung');return}
 }
 sfx=!sfx;if(sfx)audio.resume();else volume.gain.setTargetAtTime(0,audio.currentTime,.02);
 document.querySelectorAll('.audio').forEach(b=>{b.innerHTML=icon(sfx?'sound':'mute');b.setAttribute('aria-pressed',sfx)});
 soundtrack();beep(620)
}
function beep(hz){if(!sfx)return;let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.frequency.value=hz;g.gain.setValueAtTime(.105,t);g.gain.exponentialRampToValueAtTime(.001,t+.23);o.connect(g).connect(audio.destination);o.start();o.stop(t+.24)}
document.querySelector('.audio').onclick=audioToggle;
const seg=(r,d)=>{
 let p=r.p,lo=0,hi=p.length-1;
 while(hi-lo>1){let m=(lo+hi)>>1;if(p[m][2]<=d)lo=m;else hi=m}
 return lo
};
function at(r,d){
 d=clamp(d,0,r.l);let i=seg(r,d),[x,z,l]=r.p[i],[a,b,s]=r.p[i+1],t=clamp((d-l)/(s-l||1),0,1);
 return {x:lerp(x,a,t),z:lerp(z,b,t),a:atan2(a-x,b-z)}
}
function nearest(r,x,z){
 let d=1e10,j=0;for(let [a,b,l]of r.p){let q=(a-x)**2+(b-z)**2;if(q<d){d=q;j=l}}return j
}
const rail={n:'KRL Bogor',k:'KRL',p:DATA.rail.map(([x,z],i)=>[x,z,i*45]),l:(DATA.rail.length-1)*45,h:[['Bogor',0],['Cilebut',7635],['Bojong Gede',11940],['Citayam',17130],['Depok',22290],['Depok Baru',23910],['Pondok Cina',26625],['Universitas Indonesia',27555]]};
const current=()=>hero.mode===3?rail:route;
const station=(r,i)=>r===rail?r.h[i][0]:DATA.stops.find(o=>o.id===r.h[i][0])?.nama||'Halte';
const place=(r,d)=>{let i=r.h.findIndex(s=>s[1]>d+1);return i<0?0:i};
const distText=n=>n>=1000?(n/1000).toFixed(1).replace('.',',')+' km':Math.round(n)+' m';
function newTag(s,cls=''){let label=document.createElement('div');label.textContent=s;label.className=cls;$('labels').append(label);return label}
function project(label,x,y,z,clipped=false){
 compass.set(x,y,z).project(cam);
 let behind=compass.z>1||compass.z<0;
 if(behind||(!clipped&&(abs(compass.x)>1.1||abs(compass.y)>1.1))){label.hidden=true;return}
 label.hidden=false;label.style.left=clamp((1+compass.x)*innerWidth/2,49,innerWidth-49)+'px';label.style.top=clamp((1-compass.y)*innerHeight/2,50,innerHeight-20)+'px'
}
function setQuality(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,quality===0?1:quality===1?1.35:1.7));
 renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
 B.m={d:[80,125,205][quality],j:[305,465,680][quality],p:quality};
 renderer.shadowMap.enabled=quality===2;sun.castShadow=quality===2;
 scene.traverse(o=>{if(o.material)o.material.needsUpdate=true})
}
async function init(){
 $('loadStatus').textContent='Memuat jalan, bangunan, dan kendaraan…';
 renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance',alpha:false});
 drawComic=comicPass(renderer);renderer.shadowMap.type=T.PCFSoftShadowMap;
 scene=new T.Scene();cam=new T.PerspectiveCamera(64,innerWidth/innerHeight,.16,950);scene.fog=new T.FogExp2(0xcde3f1,.004);
 hemi=node(scene,new T.HemisphereLight(0xf9fcff,0xffdfbe,1.65));sun=node(scene,new T.DirectionalLight(0xffebc1,2.05));
 scene.add(sun.target);sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.036;Object.assign(sun.shadow.camera,{left:-37,right:37,top:37,bottom:-37,near:1,far:185});sun.shadow.camera.updateProjectionMatrix();
 sky=makeSky(scene);spot=node(scene,new T.SpotLight(0xfff4d3,0,37,.6,.76,1.5));scene.add(spot.target);
 const drops=new Float32Array(1050*3);for(let i=0;i<drops.length;i++)drops[i]=Math.random()*38-19;
 let rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(drops,3));rainMesh=node(scene,new T.Points(rainGeo,new T.PointsMaterial({size:.072,color:0xcbecff,transparent:true,opacity:.71,depthWrite:false})));
 setQuality();
 for(let i=0;i<3;i++){let gate=node(scene,new T.Mesh(new T.TorusGeometry(3.25,.118,8,60),basic(i?0xffdf6b:0xffc11c)));rings.push(gate)}
 me=newTag('','way');
 await B.init(scene);B.step();statue=obj(scene,geoOf('kujang'),vertexMat,1368,0,4592);statue.rotation.y=-.44;
 world=await campus(scene);
 createTraffic();updateSky();requestAnimationFrame(frame)
}
function updateSky(){
 let h=clock===0?.5+.5*sin(clockTime*.016+.8):[0,1,.46,0][clock],night=1-clamp(h*2.7,0,1),dusk=1-abs(h-.46)*1.92;
 let color=(day,gold,dark)=>new T.Color(day).lerp(new T.Color(gold),clamp(dusk,0,1)).lerp(new T.Color(dark),night).lerp(new T.Color(night>.5?0x1b3040:0x91a2ae),rain?.73:0);
 let u=sky.u;u.haze.value.copy(color(0xd2ebf5,0xffc498,0x283857));u.top.value.copy(color(0x267bcb,0x5b80b9,0x040d29));u.night.value=night;
 u.sun.value.set(.8,.05+h*h*.75,.31).normalize();hemi.intensity=.56+1.35*h;sun.intensity=(.36+2.04*h)*(rain?.46:1);sun.color.copy(color(0xfff7ed,0xffac63,0x9cb9ff));hemi.color.copy(color(0xfffeff,0xffead9,0x91aaff));
 scene.fog.color.copy(u.haze.value);scene.fog.density=(rain?2.64:1.82)/B.m.j;B.uB.uLangit.value.copy(scene.fog.color);B.uB.uMalam.value=night;B.uB.uBasah.value=+rain;rainMesh.visible=rain
}
function setActor(m){
 hero.mode=m;hero.v=0;hero.pitch=hero.roll=0;lift=jump=0;camMode=look=tilt=0;
 if(person)removeActor(person);Explore.land();soundtrack();$('alt').hidden=true;person=node(scene,m===1?Explore.player:actor(m,hero.color));$('mode').textContent=['Angkot','Jalan kaki','BisKita','KRL'][m];$('swapText').textContent=m===1?'Angkot':'Turun';$('swap').innerHTML=icon(m===1?'car':'walk');
 $('pedal').firstElementChild.textContent=m===1?'Mundur':m>1?'Pelan':'Rem';$('pedal').lastElementChild.textContent=m===1?'Maju':m>1?'Cepat':'Gas';
 $('pedal').firstElementChild.style.fontSize=m===1?'.73rem':'.9rem';
 $('turn').style.visibility=m>1?'hidden':'visible'
}
function placeHero(r,d,m,reset=true){
 Object.assign(hero,at(r,d));trip=d;rideSpeed=1;setActor(m);B.acu=hero.y=B.tinggi(hero.x,hero.z);
 if(reset&&r!==rail){hero.run=0;previous=d;checkpoint=Math.min(route.l,d+55)}
 B.step();delay=.45;ctrl.clear();scanTime=0
}
function resetPos(){
 let r=current(),d=hero.mode>1?trip:previous;placeHero(r,d,hero.mode,false);toast('Kembali ke jalur '+r.k)
}
function swap(){
 if(Explore.aircraft!==null){
  if(Explore.altitude>.25||hero.v>3)return toast('Mendarat dengan C, lalu rem hingga berhenti.');
  hero.x+=cos(hero.a)*6;hero.z-=sin(hero.a)*6;
  setActor(1);toast('Turun dari pesawat');return
 }
 let old=hero.mode;
 if(old>1){let j=old===3?nearest(route,hero.x,hero.z):trip;hero.run=0;previous=j>route.l-65?0:j;checkpoint=Math.min(route.l,previous+55)}
 if(old!==1){hero.x+=cos(hero.a)*1.85;hero.z-=sin(hero.a)*1.85}
 setActor(old===1?0:1);toast(old===1?'Naik angkot':'Jalan kaki · F untuk naik angkot')
}
function menuOff(){$('panel').close();ctrl.clear();prev=performance.now()}
function leave(){
 ++session;active=false;started=false;ctrl.clear();net.stop();if($('panel').open)menuOff();
 $('loading').hidden=$('stage').hidden=true;$('lobby').hidden=false;$('toast').hidden=true;document.body.classList.remove('inGame');
 soundtrack();if(volume)volume.gain.value=0
}
$('cancel').onclick=leave;
$('start').onsubmit=async e=>{
 e.preventDefault();if(started)return;
 let r=multiplayer?roomCode():'';if(multiplayer&&!r)return;
 hero.name=safeName($('nick').value)||'Pemain'+Math.floor(100+Math.random()*900);$('nick').value=hero.name;save('name',hero.name);save('color',hero.color);
 const token=++session;started=true;$('loading').hidden=false;$('loadTitle').textContent='Explore Bogor';
 try{
 if(!web)throw Error('Jalankan melalui HTTP atau HTTPS agar model dan WebAssembly dapat dimuat.');
 bootPromise??=init();await bootPromise;
 $('loadStatus').textContent='Menyiapkan karakter dan kendaraan…';
 await Explore.load();if(token!==session)return;
 CityMap.reset();route=DATA.routes[0];choice=0;hero.score=0;placeHero(route,0,0);
 $('loadStatus').textContent='Memuat Kampus UIKA Bogor…';
 for(let i=0;i<130;i++){if(token!==session)return;B.step();if(B.ubinDi(hero.x,hero.z)&&B.ubinDi(5,160))break;await new Promise(ok=>setTimeout(ok,90))}
 if(token!==session)return;
 if(!B.ubinDi(hero.x,hero.z))throw Error('Peta gagal dimuat. Periksa berkas peta atau koneksi lalu coba lagi.');
 hero.y=B.acu=B.tinggi(hero.x,hero.z);active=true;$('loading').hidden=$('lobby').hidden=true;$('stage').hidden=false;
 document.body.classList.add('inGame');$('wave').hidden=!multiplayer;
 net.start(r);prev=performance.now();toast('Lewati lingkaran emas untuk meraih poin.');beep(390);
 }catch(err){console.error(err);$('loadTitle').textContent='Belum bisa bermain';$('loadStatus').textContent=err.message.includes('WebGL')?'Aktifkan akselerasi grafis WebGL di browser, lalu muat ulang halaman.':err.message}
};
function tick(dt){
 const key=k=>+ctrl.has(k),go=key('KeyW')||key('ArrowUp'),back=key('KeyS')||key('ArrowDown'),steer=(key('KeyD')||key('ArrowRight'))-(key('KeyA')||key('ArrowLeft'));
 let h=hero,foot=h.mode===1,auto=h.mode>1,r=current(),t=performance.now()/1000;
 if(!B.ubinDi(h.x,h.z)){h.v=0;return}
 if(Explore.aircraft!==null)return Explore.flyStep(h,B,dt,go,back,steer,key("Space"),key("KeyC"));
 let x=h.x,z=h.z;
 if(auto){
 rideSpeed=go?3:back?.25:1;h.v=(h.mode===3?24:15)*rideSpeed;
 let d=Math.min(trip+h.v*dt,r.l),pos=at(r,d);
 if(!B.ubinDi(pos.x,pos.z)){h.v=0;return}
 trip=d;x=pos.x;z=pos.z;h.a+=angle(pos.a-h.a)*Math.min(1,dt*5);
 if(trip>=r.l){if(h.mode===3){setActor(1);toast('Tiba di Universitas Indonesia')}else{trip=0;toast('Putaran selesai')}} 
 }else{
 let slip=key('Space')&&!foot,fast=key('ShiftLeft')||key('ShiftRight');
 const drive=Explore.drive;
 h.v=drive.speed(h.v,dt,go,back,fast,slip,foot);
 h.a=drive.turn(h.a,h.v,dt,steer,foot,slip);
 h.roll=drive.lean(h.roll,h.v,dt,steer);
 x+=sin(h.a)*h.v*dt;z+=cos(h.a)*h.v*dt;
 let pt={e:x,s:z},hit=B.dorong(pt,foot?.33:1.04,h.y+lift+.15);
 if(hit){h.v*=.61;x=pt.e;z=pt.s;if(abs(h.v)<2)blockTimer+=dt}else blockTimer=0;
 if(blockTimer>1.6){blockTimer=0;toast('Tersangkut? Tekan R atau pilih Ke jalur.')}
 if(foot&&lift===0&&key('Space'))jump=5.5;
 jump-=dt*13;lift=Math.max(0,lift+jump*dt)
 }
 if(B.ubinDi(x,z)&&!Explore.solid(x,z,foot?.31:.98)){h.x=x;h.z=z}else h.v=0;
 let y=Explore.plazaHeight(h.x,h.z,B.tinggi(h.x,h.z));B.acu=y;
 if(h.mode===3)y+=.13;
 if(hypot(h.x,h.z)<350&&B.inside(h.x,h.z)<0)y=Math.max(y,.09);
 if(abs(h.y-y)>1.7||delay>0)h.y=y;else h.y=lerp(h.y,y+lift,Math.min(1,dt*23));
 if(!foot){let rise=B.tinggi(h.x+sin(h.a)*1.7,h.z+cos(h.a)*1.7)-y;h.pitch=lerp(h.pitch,-clamp(rise/1.7,-.23,.23),dt*6)}
 if(!auto){
 let goal=at(route,checkpoint);
 if(hypot(goal.x-h.x,goal.z-h.z)<6.5){
 let last=checkpoint>=route.l-1,bonus=last&&hero.run>=10;hero.run=last?0:hero.run+1;previous=last?0:checkpoint;checkpoint=last?55:Math.min(route.l,checkpoint+95);
 h.score=Math.min(9999999,h.score+(bonus?500:10));beep(last?860:680);
 if(bonus)toast('Koridor selesai! +500 poin');else if(h.score%100===0)toast(h.score+' poin · Teruskan perjalanan!')
 }
 }
}
function angle(a){return atan2(sin(a),cos(a))}
function cameraStep(dt){
 let h=hero,foot=h.mode===1,auto=h.mode>1;
 if(!drag&&performance.now()>held){look=lerp(look,0,dt*3);tilt=lerp(tilt,0,dt*3)}
 const a=h.a+look,fp=camMode===1,bird=camMode===2,L=fp?0:Explore.aircraft!==null?(Explore.aircraft===0?52:28):bird?16:foot?4.1:h.mode===3?22:auto?13:8.35;
 let H=Explore.aircraft!==null?(fp?4:12):fp?(foot?1.66:auto?2.6:1.52):bird?25:foot?2.05:auto?6.4:3.52,dx=sin(a),dz=cos(a),aim=fp?13:foot?2.7:6;
 person.visible=!fp;
 cam.position.set(h.x-dx*L,h.y+H+tilt*L*.55,h.z-dz*L);
 if(!fp)cam.position.y=Math.max(cam.position.y,B.tinggi(cam.position.x,cam.position.z)+.65);
 cam.lookAt(h.x+dx*aim,h.y+(fp?H-tilt*6:foot?1.27:auto?1.85:.92),h.z+dz*aim);
 cam.fov=lerp(cam.fov,fp?76:bird?58:61+Math.min(12,abs(h.v)*.42),dt*3);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 sky.sky.position.copy(cam.position);sky.u.time.value=clockTime;
 sun.position.set(h.x+51,h.y+59,h.z+33);sun.target.position.set(h.x,h.y,h.z);
 spot.position.set(h.x+2*sin(h.a),h.y+1.32,h.z+2*cos(h.a));spot.target.position.set(h.x+14*sin(h.a),h.y,h.z+14*cos(h.a));spot.intensity=sky.u.night.value*(foot?16:150);
 if(rain){rainMesh.position.copy(cam.position);let a=rainMesh.geometry.attributes.position;for(let i=1;i<a.array.length;i+=3){a.array[i]-=dt*21;if(a.array[i]<-19)a.array[i]+=38}a.needsUpdate=true}
}
function markers(){
 let h=hero,r=current(),index=place(r,h.mode>1?trip:previous),auto=h.mode>1,
 target=at(r,auto?(index?r.h[index][1]:r.l):checkpoint),d=hypot(target.x-h.x,target.z-h.z);
 for(let [i,ring]of rings.entries()){
 let q=checkpoint+i*95,p=at(r,q);
 ring.visible=!auto&&q<=r.l&&hypot(p.x-h.x,p.z-h.z)<270&&!!B.ubinDi(p.x,p.z);
 if(ring.visible){ring.position.set(p.x,B.tinggi(p.x,p.z)+1.1,p.z);ring.rotation.y=p.a}
 }
 if(!auto&&d<295){me.textContent=distText(d);project(me,target.x,B.tinggi(target.x,target.z)+5.2,target.z)}else me.hidden=true;
 let x=sin(h.a)*(target.z-h.z)-cos(h.a)*(target.x-h.x),z=sin(h.a)*(target.x-h.x)+cos(h.a)*(target.z-h.z);
 $('goal').textContent=!B.ubinDi(h.x,h.z)||B.error?'Memuat peta…':auto?'F untuk turun · W percepat · S perlambat':d<6?'':z<0?'Putar balik · '+distText(d):abs(x)>.64*d?(x>0?'Belok kanan':'Belok kiri')+' · '+distText(d):d>220?'Ke gerbang berikutnya · '+distText(d):'';
 $('district').textContent=r.k+' · '+station(r,index);
 if(Explore.aircraft!==null){$('district').textContent=Explore.labels[Explore.aircraft];$('goal').textContent='W gas · Spasi naik · C turun · '+Math.round(Explore.altitude)+' m'}
 $('next').textContent=auto?distText(d)+' lagi':h.score+' poin  ·  '+distText(d);
 $('progress').style.width=(auto?trip/r.l:clamp(1-d/(checkpoint-previous||95),0,1))*100+'%';
 const near=CityMap.sites.find(p=>hypot(h.x-p[1],h.z-p[2])<(p===CityMap.sites[2]?25:135));
 if(near&&Explore.aircraft===null&&h.mode<2)$('district').textContent=near[0];
 const pin=CityMap.waypoint();if(pin){
   const dx=pin[1]-h.x,dz=pin[2]-h.z,rel=angle(Math.atan2(dx,dz)-h.a);
   $('goal').textContent=(abs(rel)>2.3?'↓':abs(rel)<.38?'↑':rel<0?'→':'←')+'  '+pin[0]+' · '+distText(hypot(dx,dz))
 }else if(!auto&&(d>750||(h.mode===1&&near))&&Explore.aircraft===null){$('goal').textContent='';$('next').textContent='Jelajah bebas'}
 $('velocity').textContent=Math.round(abs(h.v)*3.6);
 $('count').textContent=!net.room?'Solo':net.connected?net.peers.size+1:'…';
}
function removePeer(p){removeActor(p.mesh);p.tag?.remove()}
function peers(dt,now){
 for(let p of net.peers.values()){
 let t=p.target,lag=clamp((now-p.since)/1000,0,.6),s=hypot(p.x-t.x,p.z-t.z)>65?1:1-Math.exp(-dt*7.5);
 p.x=lerp(p.x,t.x+sin(t.a)*t.v*lag,s);p.z=lerp(p.z,t.z+cos(t.a)*t.v*lag,s);p.y=lerp(p.y,t.y,s);p.a+=angle(t.a-p.a)*s;p.v=t.v;
 if(!p.mesh||p.mode!==t.m||p.paint!==t.c){removeActor(p.mesh);p.mode=t.m;p.paint=t.c;p.mesh=node(scene,actor(t.m,t.c));p.tag??=newTag(t.n);p.tag.style.setProperty('--tag',palette[t.c])}
 let d=hypot(p.x-hero.x,p.z-hero.z);p.mesh.visible=d<360;
 if(p.mesh.visible){pose(p.mesh,p,dt);p.tag.textContent=t.n+(t.say?' · '+phrases[t.say]:'');project(p.tag,p.x,p.y+(t.m>1?4.35:2.42),p.z)}else p.tag.hidden=true
 }
}
function frame(now){
 requestAnimationFrame(frame);if(!active||document.hidden)return;
 let dt=Math.min(.105,(now-prev)*.001);prev=now;clockTime+=dt;
 if(scanTime<=0){B.step();Explore.nearby(scene,B,hero).catch(console.error);scanTime=.22;updateSky()}scanTime-=dt;
 if(!$('panel').open){let n=Math.ceil(dt/.018);for(let i=0;i<n;i++)tick(dt/n)}else hero.v=0;
 delay-=dt;B.uB.uWkt.value=clockTime;
 world.visible=hypot(hero.x,hero.z)<670;statue.visible=hypot(hero.x-1368,hero.z-4592)<500;
 if(statue.visible)statue.position.y=B.tanah(1368,4592)+.4;
 if(sfx){engine.frequency.value=57+abs(hero.v)*3.7;volume.gain.setTargetAtTime(hero.mode===1||$('panel').open?0:.035+Math.min(.045,abs(hero.v)*.003),audio.currentTime,.08)}
 if(Explore.aircraft!==null)Explore.posePlane(hero);else if(!Explore.poseCharacter(person,hero,dt,lift))pose(person,hero,dt);cameraStep(dt);trafficStep(dt);Visual.step(dt);peers(dt,now);
 if(hudTime<=0){markers();drawMap();hudTime=.084}hudTime-=dt;
 drawComic(scene,cam,quality)
}

const traffic=[];
function createTraffic(){
 for(let i=0;i<13;i++){let walk=i>8,mesh=node(scene,actor(walk?1:i===0?2:4,[0,1,2,3,4][i%5]));mesh.visible=false;traffic.push({mode:walk?1:i===0?2:4,mesh,v:walk?1.2:i===0?9:10+i%5,d:0,walk})}
}
function trafficStep(dt){
 let near=nearestFast;
 if(clockTime>near.time||near.route!==route){near.time=clockTime+1.2;near.route=route;near.d=nearest(route,hero.x,hero.z)}
 for(let [i,t]of traffic.entries()){
 if(quality===0&&[2,3,5,6,10,12].includes(i)){t.mesh.visible=false;continue}
 let a=route.l;
 if(!t.d||Math.min(abs(t.d-near.d),a-abs(t.d-near.d))>225)t.d=(near.d+(!i?113:((i*47+25)%326)-165)+a)%a;
 t.d=(t.d+t.v*dt)%a;let p=at(route,t.d),side=t.walk?5.55:(i%2?-2.45:.58);
 t.x=p.x+cos(p.a)*side;t.z=p.z-sin(p.a)*side;
 let gap=hypot(t.x-hero.x,t.z-hero.z);t.mesh.visible=gap<210&&gap>(t.walk?1.1:t.mode===2?11:6.8)&&!!B.ubinDi(t.x,t.z);
 if(!t.mesh.visible)continue;
 t.y=B.tinggi(t.x,t.z)+.03;t.a=p.a;pose(t.mesh,t,dt)
 }
}
const nearestFast={time:0,d:0};
function drawMap(){
 let c=$('mini'),g=c.getContext('2d'),r=current(),h=hero;
 g.fillStyle=Explore.light?'#c1deb5':'#213630';g.fillRect(0,0,340,340);g.save();g.translate(170,170);g.rotate(h.a-PI);const zoom=Explore.wide?.46:.96;g.scale(zoom,zoom);g.translate(-h.x,-h.z);
 g.lineCap='round';g.lineJoin='round';
 for(let u of B.ubin.values()){
 if(!u.jd)continue;let x=(u.tx+.5)*500,z=(u.ty+.5)*500;if(abs(x-h.x)>445||abs(z-h.z)>445)continue;
 let J=u.jp,D=u.jd;
 for(let k=0;k<J.length;k+=6){
 let road=J[k];g.lineWidth=Math.max(2,J[k+2]);g.strokeStyle=road===11||road===13?'#3188ac':road===10?'#c6a28d':Explore.light?(road<5?'#f8faf1':'#849397'):road<5?'#80938e':'#51655d';g.beginPath();
 for(let i=J[k+4];i<J[k+4]+J[k+5];i++)g.lineTo(x+D[i*4],z+D[i*4+2]);g.stroke()
 }
 }
 g.beginPath();for(let [x,z]of DATA.camp.lantai.p)g.lineTo(x,z);g.closePath();g.fillStyle='#33664d';g.fill();
 g.lineWidth=5;g.strokeStyle='#ffcd36';g.beginPath();let on=false;
 for(let [x,z]of r.p){if(abs(h.x-x)>420||abs(h.z-z)>420){on=false;continue}if(!on)g.moveTo(x,z);else g.lineTo(x,z);on=true}g.stroke();
 function dot(x,z,col,rad){g.fillStyle=col;g.beginPath();g.arc(x,z,rad,0,TAU);g.fill();g.strokeStyle='#111f29';g.lineWidth=2;g.stroke()}
 const pin=CityMap.waypoint();if(pin){
   let D=hypot(pin[1]-h.x,pin[2]-h.z)||1,f=Math.min(1,142/(D*zoom));
   dot(h.x+(pin[1]-h.x)*f,h.z+(pin[2]-h.z)*f,'#fc6639',11/zoom)
 }
 if(h.mode<2&&!pin){let p=at(r,checkpoint);dot(p.x,p.z,'#ffc924',10)}
 for(let p of net.peers.values())dot(p.x,p.z,palette[p.target.c],9);
 g.restore();g.fillStyle='white';g.strokeStyle='#13283a';g.lineWidth=3;g.beginPath();g.moveTo(170,151);g.lineTo(184,183);g.lineTo(170,178);g.lineTo(156,183);g.closePath();g.fill();g.stroke();
 g.font='bold 20px Arial';g.textAlign='center';g.fillText('U',170+sin(h.a)*147,177+cos(h.a)*147)
}
function help(){
 return '<p>Lewati setiap lingkaran emas untuk mendapat <b>10 poin</b>. Ikuti garis kuning di peta kecil hingga putaran selesai. Gunakan menu Peta untuk berpindah halte atau naik angkutan umum.</p><p><b>W / S</b> Gas dan rem atau mundur<br><b>A / D</b> Belok kiri dan kanan<br><b>Shift</b> Lari atau tambah kecepatan<br><b>Spasi</b> Rem tangan atau lompat<br><b>F</b> Jalan kaki atau naik angkot<br><b>V</b> Ganti kamera · <b>R</b> Kembali ke jalur<br><b>L</b> Peta langsung · <b>M</b> Peta dan pesawat · <b>Tab</b> Pemain · <b>Esc</b> Menu</p><p>Di HP, tahan tombol gerak dan geser layar untuk melihat sekitar. Sentuh peta kecil untuk memilih tujuan.</p><p>Di pesawat, tahan W hingga melaju lalu tahan Spasi untuk naik. C untuk turun. F untuk keluar setelah mendarat.</p><p>Aset 3D oleh chalidade, https://github.com/chalidade/character-3d. Material dan animasi disesuaikan.</p><small>Explore Bogor · Tohir Solehudin<br>Geometri © kontributor OpenStreetMap (ODbL). Elevasi Terrain Tiles, SRTM. Simulasi untuk bermain.</small>'
}
const panel=$('panel'),panelBody=$('panelBody');
function btn(act,text,i=''){return '<button data-act="'+act+'">'+(i?icon(i):'')+text+'</button>'}
function show(which){
 ctrl.clear();if(!panel.open)panel.showModal();panel.dataset.section=which;panelBody.replaceChildren();
 const title=t=>$('panelName').textContent=t;
 if(which==='local'){title('Mabar lewat server');panelBody.innerHTML='<p>Untuk bermain di Wi-Fi yang sama, buka <b>Mulai-LAN.bat</b> di folder Explore Bogor. Buka alamat LAN yang tampil pada kedua perangkat, lalu pilih kode ruang yang sama.</p><p>Untuk teman di jaringan lain, gunakan <b>Mulai-Online.bat</b> dengan cloudflared atau ngrok yang sudah siap. Bagikan alamat HTTPS yang muncul. Panduan ada di BACA-SAYA.md.</p><p>Mode Solo bisa dimainkan dari berkas ini.</p>'+btn('close','Mengerti');return}
 if(which==='help'){title('Cara bermain');panelBody.innerHTML=help();return}
 if(which==='menu'){
 title('Explore Bogor');
 panelBody.innerHTML='<button data-act="close" class="yellow">'+icon('play')+'Lanjutkan</button><div class="row">'+btn('map','Peta & rute','map')+btn('users','Pemain','people')+'</div><div class="row">'+btn('swap',Explore.aircraft!==null?'Turun pesawat':hero.mode===1?'Naik angkot':'Jalan kaki',hero.mode===1&&Explore.aircraft===null?'car':'walk')+btn('reset','Ke jalur','flag')+'</div><div class="row">'+btn('time',['Otomatis','Siang','Senja','Malam'][clock],'sun')+btn('rain',rain?'Hujan':'Cerah')+'</div><div class="row">'+btn('audio',sfx?'Suara aktif':'Tanpa suara',sfx?'sound':'mute')+btn('quality',['Ringan','Sedang','Tinggi'][quality])+'</div><small>Ketuk waktu, cuaca, atau kualitas grafis untuk mengganti pengaturan.</small>'+btn('song','Pilih musik lokal')+(personalSong?btn('nextSong','Lagu berikutnya · '+(songIndex+1)+' / '+playlist.length)+btn('original','Gunakan musik asli'):'')+btn('help','Panduan','help')+btn('exit','Kembali ke lobi');return
 }
 if(which==='users'){
 title(net.room?'Ruang '+net.room:'Permainan solo');
 if(net.room)panelBody.innerHTML='<p>'+(net.failure||(net.connected?(1+net.peers.size)+' dari 16 pemain':'Menghubungkan…'))+'</p>'+btn('invite','Salin tautan ruang','link');
 let rows=[{n:hero.name+' (Anda)',score:hero.score},...Array.from(net.peers.values(),p=>p.target)].sort((a,b)=>b.score-a.score);
 for(let p of rows){let div=document.createElement('div');div.className='entry';let name=document.createElement('span');name.textContent=p.n;let value=document.createElement('b');value.textContent=p.score+' poin';div.append(name,value);panelBody.append(div);
 if(p.id){let b=document.createElement('button');b.textContent='Susul';b.onclick=()=>{if(!net.peers.has(p.id))return toast('Pemain sudah keluar');menuOff();setActor(0);Object.assign(hero,{x:p.x-sin(p.a)*6,z:p.z-cos(p.a)*6,y:p.y,a:p.a});B.step();hero.run=0;previous=nearest(route,hero.x,hero.z);if(previous>route.l-65)previous=0;checkpoint=Math.min(route.l,previous+55);delay=.45};div.append(b)}
 }
 if(net.room)panelBody.insertAdjacentHTML('beforeend',btn('users','Perbarui daftar')+'<small>Bagikan tautan kepada teman. Saat memakai server lokal, gunakan alamat LAN yang sama di semua perangkat.</small>');return
 }
 if(which==='talk'){title('Sapa teman');panelBody.innerHTML=phrases.map((s,i)=>i?btn('say'+i,s):'').join('');return}
 if(which==='map'){title('Peta Bogor');CityMap.launch(DATA.routes[selected]);return}
}
async function travel(k,place){
 const token=session;
 const flying=k.startsWith('fly'),idx=flying?Number(k.slice(3)):-1;
 const [x,z]=place?place.slice(1,3):k==='home'?Explore.home:Explore.base;
 const old={x:hero.x,z:hero.z,a:hero.a,y:hero.y};
 active=false;$('loading').hidden=false;
 $('loadStatus').textContent=place?'Menuju '+place[0]+'…':k==='home'?'Menuju rumah Tohir…':'Menyiapkan Lanud Atang Sendjaja…';
 try{
  setActor(1);hero.x=x;hero.z=z+(place&&place!==CityMap.sites[4]&&place!==CityMap.sites[5]?0:k==='home'||place===CityMap.sites[4]?12:27);hero.a=place?place[3]:Math.PI;
  if(flying){
   const aircraft=await Explore.fly(idx);if(token!==session)return;
   removeActor(person);person=node(scene,aircraft);
   hero.x=-4250;hero.z=-2220;hero.a=2.804;camMode=0;
   $('swapText').textContent='Turun';$('swap').innerHTML=icon('walk');soundtrack();
   $('mode').textContent=Explore.labels[idx];$('alt').hidden=false;
   $('pedal').firstElementChild.textContent='Rem';$('pedal').lastElementChild.textContent='Gas'
  }
  for(let i=0;i<140;i++){
   if(token!==session)return;
   B.step();if(B.ubinDi(hero.x,hero.z))break;if(B.ubin.get(Math.floor(hero.x/500)+'_'+Math.floor(hero.z/500))?.kosong)throw Error('Pilih lokasi di dalam wilayah permainan.');
   await new Promise(ok=>setTimeout(ok,80))
  }
  if(!B.ubinDi(hero.x,hero.z))throw Error('Wilayah belum termuat');
  hero.y=B.acu=B.tinggi(hero.x,hero.z);ctrl.clear();
  if(place){
   const q={e:hero.x,s:hero.z};B.dorong(q,.46,hero.y+.15);hero.x=q.e;hero.z=q.s;
   hero.y=B.acu=B.tinggi(hero.x,hero.z);previous=nearest(route,hero.x,hero.z);
   checkpoint=Math.min(route.l,previous+55);scanTime=0;
  }
  toast(place?place[0]:flying?'W gas, Spasi naik, C turun':k==='home'?'Rumah Tohir · Cibatok':'Lanud Atang Sendjaja')
 }catch(e){if(token===session){setActor(1);Object.assign(hero,old);B.step();toast(e.message)}}
 finally{if(token===session){$('loading').hidden=true;active=true;prev=performance.now()}}
}
function action(k){
 if(!k)return;
 if(['users','menu','talk','help','map'].includes(k)){if(k==='map')selected=choice;show(k);return}
 if(k==='invite')return invite();
 if(k==='song'){$('song').click();return}
 if(k==='nextSong'){nextSong();return}
 if(k==='original'){clearSongs();$('song').value='';soundtrack();return show('menu')}
 if(k==='audio'){audioToggle();return show('menu')}
 if(k==='wide'){Explore.mapSize();return}
 
 if(k==='time'){clock=(clock+1)%4;updateSky();return show('menu')}
 if(k==='rain'){rain=!rain;updateSky();return show('menu')}
 if(k==='quality'){quality=(quality+1)%3;setQuality();return show('menu')}
 if(k.startsWith('route')){selected=+k.slice(5);const p=DATA.routes[selected].p;const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);CityMap.focus((Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2,Math.min(8,70000/(Math.max(...xs)-Math.min(...xs))));return show('map')}
 if(panel.open)menuOff();
 if(k==='home'||k==='base'||k.startsWith('fly')){travel(k);return}
 if(k==='exit')leave();
 if(k==='swap')swap();if(k==='reset')resetPos();if(k==='camera'){camMode=(camMode+1)%3;toast(['Kamera belakang','Orang pertama','Kamera atas'][camMode])}
 if(k.startsWith('say')){net.saying=+k.slice(3);net.latest=performance.now()+4500;toast(phrases[net.saying])}
 if(k.startsWith('stop')||k==='bus'){
 choice=selected;route=DATA.routes[choice];let j=k==='bus'?route.h.map((o,i)=>{let p=at(route,o[1]);return [hypot(hero.x-p.x,hero.z-p.z),i]}).sort((a,b)=>a[0]-b[0])[0][1]:+k.slice(4);
 placeHero(route,route.h[j][1],k==='bus'?2:0);toast(station(route,j))
 }
 if(k==='rail'){placeHero(rail,0,3);toast('KRL · Bogor ke Universitas Indonesia')}
}
$('closePanel').onclick=menuOff;panel.oncancel=()=>ctrl.clear();
document.addEventListener('click',e=>action(e.target.closest('[data-act]')?.dataset.act));
addEventListener('keydown',e=>{
 if(active&&panel.open&&e.code==="KeyM"&&e.target.tagName!=='INPUT'){menuOff();return}
 if(!active||panel.open||e.metaKey||e.ctrlKey||e.altKey)return;
 let k=e.code,cmd={KeyN:'nextSong',KeyL:'wide',KeyM:'map',KeyV:'camera',KeyR:'reset',KeyF:'swap',Tab:'users',Escape:'menu',KeyT:net.room?'talk':null}[k];
 if(cmd){e.preventDefault();if(!e.repeat)action(cmd);return}
 if(/^(Key[WASDC]|ShiftLeft|ShiftRight|Space|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(k)){e.preventDefault();ctrl.add(k)}
});
addEventListener('keyup',e=>ctrl.delete(e.code));addEventListener('blur',()=>{ctrl.clear();drag=null;document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))});
for(let button of document.querySelectorAll('[data-key]')){
 let key=button.dataset.key;button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);ctrl.add(key);button.classList.add('down')};
 button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>{ctrl.delete(key);button.classList.remove('down')}
}
$('view').onpointerdown=e=>{drag=[e.clientX,e.clientY];$('view').setPointerCapture(e.pointerId)};
$('view').onpointermove=e=>{if(!drag)return;look-=(e.clientX-drag[0])*.008;tilt=clamp(tilt+(e.clientY-drag[1])*.005,-.5,1);drag=[e.clientX,e.clientY]};
$('view').onlostpointercapture=()=>{drag=null;held=performance.now()+950;look=angle(look)};
addEventListener('resize',()=>{if(renderer&&sun)setQuality()});
addEventListener('pageshow',e=>{if(e.persisted&&active&&multiplayer)net.start(roomCode())});
