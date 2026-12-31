'use strict';
// Map in metres, east and south from UIKA. The image is georeferenced by the same manifest as the terrain.
const CityMap=(()=>{
 const [west,north,width,height]=DATA.ix.peta, cells=new Set(DATA.cells);
 const sites=[
  ['Kampus UIKA Bogor',-45,171,Math.PI-.13,'UIKA'],
  ['IPB University · Kampus Dramaga',-7261,351,Math.PI+.10,'IPB'],
  ['Tepas Lawang Salapan Dasakreta',1352,4552,-Math.PI/2,'Lawang Salapan'],
  ['Tugu Kujang',1376,4559,-.23,'Tugu Kujang'],
  ['Rumah Tohir',...Explore.home,Math.PI,'Tohir'],
  ['Lanud Atang Sendjaja',...Explore.base,Math.PI,'Lanud'],
  ['Stasiun Bogor',-241,3780,Math.PI,'Stasiun'],
  ['Kebun Raya Bogor',700,4745,Math.PI,'Kebun Raya'],
  ['Puncak · Gunung Mas',19780,15821,1,'Puncak'],
  ['Taman Safari',17113,17010,2,'Safari'],
  ['Cibinong',3545,-8729,0,'Cibinong']
 ];
 const places=[...sites,...DATA.places.map(q=>[q[0],q[1],q[2],0])];
 const has=(x,z)=>cells.has(Math.floor(x/2000)+'_'+Math.floor(z/2000));
 let pin=null,goal=null,draw=null,zoom=1,ox=west+width/2,oz=north+height/2;
 function mark(p){pin=p;if($('pinText')){$('pinText').textContent=p?p[0]:'Pilih titik di peta';$('pinActions').hidden=!p}draw?.()}
 function focus(x,z,k=10){ox=x;oz=z;zoom=k;draw?.()}
 function launch(r){
  panelBody.innerHTML='<section id="geo"><canvas id="mapView" aria-label="Peta seluruh Bogor"></canvas><nav id="geoTools">'+btn('all','Seluruh peta')+btn('self','Posisi saya')+btn('theme',Explore.light?'Gelap':'Terang')+'</nav><div id="zoom">'+btn('plus','+')+btn('minus','−')+'</div><div id="pinBox"><strong id="pinText"></strong><div id="pinActions" class="row">'+btn('navigate','Tandai')+btn('visit','Ke sini')+'</div></div></section><aside id="dest"><input id="searchPlace" type="search" aria-label="Cari lokasi" placeholder="Cari kampus, desa, atau tempat"><div id="found"></div><small>TERBANG DARI LANUD</small><div class="fleet">'+Explore.labels.map((n,i)=>btn('fly'+i,n)).join('')+'</div><small>BISKITA & KRL</small><div class="row">'+DATA.routes.map((o,i)=>'<button data-act="route'+i+'" class="'+(i===selected?'active':'')+'">'+o.k+'</button>').join('')+'</div><b>'+r.n+' · '+distText(r.l)+'</b>'+btn('bus','Naik BisKita '+r.k)+btn('rail','Naik KRL dari Stasiun Bogor')+'<div id="haltes">'+r.h.map((o,i)=>btn('stop'+i,(i+1)+'. '+station(r,i))).join('')+'</div></aside>';
  const can=$('mapView'),ctx=can.getContext('2d'),points=new Map();
  let s=1,w=1,h=1,dragStart,prevDist,dragged=false,pins=[];
  function search(){
   const q=$('searchPlace').value.trim().toLowerCase(),box=$('found');box.replaceChildren();
   for(const p of (q?places.filter(p=>p[0].toLowerCase().includes(q)):sites).slice(0,q?24:6)){
    const b=document.createElement('button');b.textContent=p[0];b.onclick=()=>{focus(p[1],p[2],35);mark(p)};box.appendChild(b)
   }
   if(!box.children.length)box.textContent='Lokasi tidak ditemukan'
  }
  $('searchPlace').oninput=search;search();
  const project=(x,z)=>[w/2+(x-ox)*s,h/2+(z-oz)*s];
  const locate=(x,y)=>[ox+(x-w/2)/s,oz+(y-h/2)/s];
  const xy=e=>{let b=can.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  function scale(f,x=w/2,y=h/2){
   const [a,b]=locate(x,y),k=clamp(zoom*f,1,180);
   if(k===1)return focus(west+width/2,north+height/2,1);
   focus(a-(x-w/2)/s*zoom/k,b-(y-h/2)/s*zoom/k,k)
  }
  can.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.002),...xy(e))};
  can.onpointerdown=e=>{
   can.setPointerCapture(e.pointerId);points.set(e.pointerId,xy(e));dragStart=xy(e);dragged=points.size>1;prevDist=0
  };
  can.onpointermove=e=>{
   const p=points.get(e.pointerId);if(!p)return;
   let [x,y]=xy(e);points.set(e.pointerId,[x,y]);
   if(points.size===2){let [a,b]=points.values(),d=hypot(a[0]-b[0],a[1]-b[1]);if(prevDist&&d>1)scale(d/prevDist,(a[0]+b[0])/2,(a[1]+b[1])/2);prevDist=d;return}
   if(hypot(x-dragStart[0],y-dragStart[1])>4)dragged=true;
   if(dragged)focus(clamp(ox-(x-p[0])/s,west,west+width),clamp(oz-(y-p[1])/s,north,north+height),zoom)
  };
  can.onpointercancel=e=>points.delete(e.pointerId);
  can.onpointerup=e=>{
   points.delete(e.pointerId);if(dragged)return;
   const [x,y]=xy(e),[a,b]=locate(x,y),hit=pins.find(v=>hypot(x-v[0],y-v[1])<15);
   if(hit)mark(hit[2]);else if(has(a,b))mark(['Titik pilihan',a,b,0]);else mark(null)
  };
  can.ondblclick=e=>{e.preventDefault();if(pin)choose('visit')};
  can.oncontextmenu=e=>{e.preventDefault();if(pin)choose('navigate')};
  draw=()=>{
   if(!can.isConnected)return;
   w=can.clientWidth;h=can.clientHeight;if(!w||!h)return;
   let res=Math.min(2,devicePixelRatio);
   can.width=w*res;can.height=h*res;ctx.scale(res,res);
   s=Math.min(w/width,h/height)*zoom;const [a,b]=project(west,north);
   ctx.fillStyle=Explore.light?'#dae4dd':'#142d39';ctx.fillRect(0,0,w,h);
   if(mapImage.naturalWidth){ctx.save();if(!Explore.light)ctx.filter='brightness(40%) saturate(70%)';ctx.drawImage(mapImage,a,b,width*s,height*s);ctx.restore()}
   const line=(arr,color,thick)=>{ctx.beginPath();for(let p of arr)ctx.lineTo(...project(p[0],p[1]));ctx.strokeStyle=color;ctx.lineWidth=thick;ctx.stroke()};
   if(zoom>15){
    const opacity=clamp((zoom-15)/16,0,1);
    ctx.fillStyle=Explore.light?'rgba(199,220,203,'+(.38*opacity)+')':'rgba(10,43,56,'+(.72*opacity)+')';
    ctx.fillRect(0,0,w,h);
    // Draw precise local streets over the overview when the terrain is already loaded.
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    ctx.globalAlpha=Math.min(.97,(zoom-15)/16);
    for(const tile of B.ubin.values()){
     if(!tile.jd)continue;
     const x=(tile.tx+.5)*500,z=(tile.ty+.5)*500;
     if(Math.abs(x-ox)>w/(2*s)+260||Math.abs(z-oz)>h/(2*s)+260)continue;
     const lanes=tile.jp,points=tile.jd;
     for(let j=0;j<lanes.length;j+=6){
      const kind=lanes[j],start=lanes[j+4],end=start+lanes[j+5];
      ctx.beginPath();
      for(let i=start;i<end;i++)ctx.lineTo(...project(x+points[i*4],z+points[i*4+2]));
      ctx.strokeStyle=Explore.light?'#728b91':'#172d33';ctx.lineWidth=Math.max(1,lanes[j+2]*s)+1.4;ctx.stroke();
      ctx.strokeStyle=kind===11||kind===13?'#308cbc':kind===10?'#bd9074':Explore.light?(kind<5?'#fffdf1':'#d8e2db'):(kind<5?'#839d9f':'#445f62');
      ctx.lineWidth=Math.max(1.5,lanes[j+2]*s);ctx.stroke()
     }
    }
    ctx.restore()
   }
   line(DATA.rail,'#b04a64',1.8);
   for(const path of DATA.routes)if(path!==r)line(path.p,'#167d955c',1.6);
   line(r.p,'#27343f',4);line(r.p,'#ffbd21',2.6);pins=[];
   if(zoom>8)for(const [id,d] of r.h){let p=at(r,d);let [x,y]=project(p.x,p.z);ctx.beginPath();ctx.arc(x,y,5,0,TAU);ctx.fillStyle='white';ctx.fill();ctx.strokeStyle='#156073';ctx.lineWidth=2;ctx.stroke()}
   let used=[];
   function dot(p,label,color,force=false){
    let [x,y]=project(p[1],p[2]);if(x<0||y<0||x>w||y>h)return;
    ctx.font='bold 12px Jakarta, Arial';let tw=ctx.measureText(label).width+16;
    let left=clamp(x-tw/2,2,w-tw-2),top=y-37;
    if(!force&&used.some(t=>left<t[0]+t[2]+4&&left+tw+4>t[0]&&Math.abs(top-t[1])<36))return;
    used.push([left,top,tw]);pins.push([x,y,p]);
    ctx.fillStyle=color;ctx.strokeStyle='white';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(x,y,6,0,TAU);ctx.fill();ctx.stroke();
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(left,top,tw,23,6);ctx.fill();
    ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(label,left+tw/2,top+16)
   }
   if(pin)dot(pin,pin[4]||pin[0],'#a04c1f',true);
   if(goal&&pin!==goal)dot(goal,'Tujuan','#ad3c1a',true);
   for(const i of [0,1,3,4,5,8,10,2,6,7,9]){const p=sites[i];if(p!==pin)dot(p,p[4],'#0c5262')}
   ctx.font='bold 12px Jakarta,Arial';ctx.lineWidth=3;ctx.textAlign='center';ctx.strokeStyle=Explore.light?'#f2f6e9':'#0e2430';ctx.fillStyle=Explore.light?'#243644':'#fdf5dc';
   for(const [n,x,z,k] of DATA.places){
    if(k!=='city'&&k!=='town'&&zoom<7)continue;
    let [a,b]=project(x,z);if(a<46||a>w-46||b<60||b>h-43)continue;
    const tw=ctx.measureText(n).width+13;
    if(used.some(t=>a-tw/2<t[0]+t[2]+4&&a+tw/2+4>t[0]&&Math.abs(b-12-t[1])<31))continue;
    used.push([a-tw/2,b-12,tw]);ctx.strokeText(n,a,b);ctx.fillText(n,a,b)
   }
   let [px,py]=project(hero.x,hero.z);ctx.translate(px,py);ctx.rotate(-hero.a);ctx.beginPath();ctx.moveTo(0,12);ctx.lineTo(-8,-8);ctx.lineTo(0,-5);ctx.lineTo(8,-8);ctx.closePath();ctx.fillStyle='#106dd3';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
  };
  if(CityMap.observer)CityMap.observer.disconnect();const ro=CityMap.observer=new ResizeObserver(()=>{if(!can.isConnected)return ro.disconnect();draw()});ro.observe(can);
  if(!mapImage.naturalWidth){mapImage.onload=draw;mapImage.src='art/peta.webp'}
  mark(pin);
  function choose(k){
   if(k==='all'){pin=null;focus(west+width/2,north+height/2,1);mark(null)}
   if(k==='self')focus(hero.x,hero.z,52);
   if(k==='theme'){Explore.theme();$('geoTools').querySelector('[data-act=theme]').textContent=Explore.light?'Gelap':'Terang';draw()}
   if(k==='plus'||k==='minus')scale(k==='plus'?1.75:1/1.75);
   if(k==='visit'&&pin){goal=null;menuOff();travel('place',pin)}
   if(k==='navigate'&&pin){goal=pin;menuOff();toast('Tujuan · '+pin[0])}
  }
  // A tap immediately after a pinch or pan may not receive a compatibility mouse click.
  // Honor a single touch on the map controls. Never turn a pan into a tap.
  const geo=$('geo');
  let tap;
  geo.addEventListener('touchstart',e=>{
   const b=e.target.closest('button');
   tap=b&&e.touches.length===1?{b,x:e.touches[0].clientX,y:e.touches[0].clientY}:null
  },{passive:true});
  geo.addEventListener('touchcancel',()=>{tap=null},{passive:true});
  geo.addEventListener('touchend',e=>{
   const a=tap,t=e.changedTouches[0];tap=null;
   if(!a||!t||e.touches.length||!e.cancelable||hypot(t.clientX-a.x,t.clientY-a.y)>9)return;
   e.preventDefault();a.b.click()
  },{passive:false});
  $('geo').onclick=e=>{const b=e.target.closest('[data-act]');if(b){e.stopPropagation();choose(b.dataset.act)}};
 }
 function waypoint(){if(goal&&hypot(hero.x-goal[1],hero.z-goal[2])<12){toast('Tiba di '+goal[0]);goal=null}return goal}
 return {launch,waypoint,sites,focus,reset:()=>{goal=pin=null;focus(west+width/2,north+height/2,1)},get zoom(){return zoom},get pin(){return pin}}
})();
