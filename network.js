'use strict';
const phrases=['','Halo!','Ayo konvoi!','Tunggu aku','Ikuti aku','Sampai di sini','Mantap!'];
const net={
 room:'',token:'',timer:0,saying:0,latest:0,connected:false,failure:'',peers:new Map,
 start(room){
 this.stop();if(!room)return;
 this.room=room;this.token=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
 this.poll(this.token)
 },
 stop(){
 clearTimeout(this.timer);
 if(this.token)fetch('sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:this.room,key:this.token,leave:true}),keepalive:true}).catch(()=>{});
 this.token='';this.room='';this.connected=false;this.failure='';this.saying=0;
 for(let peer of this.peers.values())removePeer(peer);this.peers.clear();
 },
 async poll(key){
 if(!key||this.token!==key)return;
 const round=x=>+x.toFixed(3);
 const body=JSON.stringify({key,room:this.room,n:hero.name,c:hero.color,x:round(hero.x),z:round(hero.z),y:round(hero.y),v:round(hero.v),a:round(hero.a%(2*Math.PI)),m:hero.mode,say:performance.now()<this.latest?this.saying:0,score:hero.score});
 const started=performance.now();
 try{
 let res=await fetch('sync',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(6500)});
 if(!(res.headers.get('content-type')||'').includes('application/json'))throw Error();
 let data=await res.json();if(key!==this.token)return;
 if(!res.ok)throw Error(data.error||'Sinkronisasi tertunda');
 if(!this.connected&&hero.score===0&&Math.abs(hero.v)<.1&&data.peers.length){
 for(let i=0;i<16&&data.peers.some(t=>Math.hypot(t.x-hero.x,t.z-hero.z)<5);i++){
 hero.x-=Math.sin(hero.a)*6;hero.z-=Math.cos(hero.a)*6
 }
 }
 this.connected=true;this.failure='';let now=performance.now();
 for(let other of data.peers){
 let peer=this.peers.get(other.id);
 if(!peer){peer={x:other.x,y:other.y,z:other.z,a:other.a};this.peers.set(other.id,peer);toast(other.n+' bergabung')}
 peer.target=other;peer.since=now-other.age;peer.last=now;
 }
 for(let [id,peer]of this.peers)if(!data.peers.some(p=>p.id===id)){removePeer(peer);this.peers.delete(id)}
 }catch(e){
 if(key!==this.token)return;
 if(!this.failure){this.failure=e.message?.startsWith('Ruang penuh')?e.message:'Koneksi terputus. Mencoba lagi…';toast(this.failure)}
 this.connected=false;for(let [id,p]of this.peers)if(performance.now()-p.last>12500){removePeer(p);this.peers.delete(id)}
 }
 if(key===this.token)this.timer=setTimeout(()=>this.poll(key),document.hidden?4000:!this.connected?3000:Math.max(100,(this.peers.size||performance.now()<this.latest?420:1350)-(performance.now()-started)));
 }
};
addEventListener('pagehide',()=>net.stop());
