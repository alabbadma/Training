import QrScanner from './qr-scanner.min.js';

const el=id=>document.getElementById(id),eventKey=new URLSearchParams(location.search).get('event');
let reader,locked=false,starting=false,facing='environment',audio,lastCode='',active=false;
function board(kind,title,detail=''){const b=el('board');b.hidden=false;b.className=kind;b.offsetWidth;b.classList.add('flash');b.querySelector('strong').textContent=title;b.querySelector('span').textContent=detail}
const soundFiles = {ready:'ready.wav',green:'success.wav',orange:'error.wav',red:'error.wav'};
const sounds = new Map();
let currentSource, soundSequence=0;
function prepareAudio(){
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return;
 try{
   audio??=new Context();
   audio.resume().catch(()=>{});
   for(const file of new Set(Object.values(soundFiles))){
     if(sounds.has(file))continue;
     const buffer=fetch(new URL('./'+file,import.meta.url))
       .then(response=>{if(!response.ok)throw Error();return response.arrayBuffer()})
       .then(bytes=>audio.decodeAudioData(bytes))
       .catch(()=>{sounds.delete(file);return null});
     sounds.set(file,buffer);
   }
 }catch{}
}
async function tone(kind){
 const sequence=++soundSequence;
 if(currentSource){currentSource.stop();currentSource=null}
 const buffer=await sounds.get(soundFiles[kind]);
 if(!buffer||sequence!==soundSequence||audio.state!=='running')return;
 const source=audio.createBufferSource();
 source.buffer=buffer;source.connect(audio.destination);
 source.onended=()=>{source.disconnect();if(currentSource===source)currentSource=null};
 currentSource=source;source.start()
}

// Match the detection area to the visible crop of object-fit: cover.
function scanRegion(video){
 const vw=video.videoWidth, vh=video.videoHeight;
 const ratio=video.clientWidth / video.clientHeight || 16/9;
 const width=Math.max(1,Math.min(vw,Math.round(vh*ratio)));
 const height=Math.max(1,Math.min(vh,Math.round(vw/ratio)));
 // A compact frame is decoded faster on phones while the whole visible camera area stays active.
 const scale=Math.min(1,512/width);
 return {x:Math.floor((vw-width)/2),y:Math.floor((vh-height)/2),width,height,
   downScaledWidth:Math.max(1,Math.round(width*scale)),downScaledHeight:Math.max(1,Math.round(height*scale))}
}
function buttons(){
 el('flip').disabled=locked||starting;
 el('scan').disabled=locked||starting;
}
async function result({data:code}){
 if(!active||locked||starting||!code||lastCode===code)return;
 lastCode=code;locked=true;buttons();
 el('board').hidden=true;
 try{
   const args={event_key:eventKey,code,approve:false};
   let r=await rpc('wp_scan',args);
   if(r.confirm){
     if(confirm('اعتماد الانصراف المبكر لـ '+r.name+'؟'))r=await rpc('wp_scan',{...args,approve:true});
     else r={kind:'orange',message:'تم إلغاء الانصراف المبكر',name:r.name}
   }
   board(r.kind,r.message,[r.name,r.time].filter(Boolean).join(' · '));tone(r.kind)
 }catch(e){board('red','تعذّر تأكيد التسجيل',e.message);tone('red')}
 finally{locked=false;buttons()}
}
async function focusCamera(){
 const track=el('camera').srcObject?.getVideoTracks()[0];
 try{if(track?.getCapabilities?.().focusMode?.includes('continuous'))
   await track.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch{}
}
async function start(flip=false){
 if(locked||starting)return;starting=true;buttons();
 try{
   const video=el('camera');el('board').hidden=true;
   if(!reader)reader=new QrScanner(video,result,{preferredCamera:facing,maxScansPerSecond:100,calculateScanRegion:scanRegion,returnDetailedScanResult:true});
   if(flip){facing=facing==='environment'?'user':'environment';await reader.setCamera(facing)}
   if(!active){await reader.start();active=true}
   lastCode='';
   prepareAudio();
   if(!flip)void tone('ready');
   void focusCamera()
 }catch(e){if(reader){reader.destroy();reader=null}active=false;board('red','تعذّر تشغيل الكاميرا',String(e.message||e))}
 finally{starting=false;buttons()}
}
function stop(){active=false;reader?.destroy();reader=null}
el('scan').onclick=()=>start();el('flip').onclick=()=>start(true);
window.addEventListener('pagehide',stop);
async function enter(){const role=await rpc('wp_role');if(!['admin','scanner'].includes(role))throw Error('يلزم حساب معتمد للكشك');const ev=await rpc('wp_info',{ev:eventKey});if(!ev)throw Error('الورشة غير مفعلة');el('title').textContent=document.title=ev.title;el('title').style.color=ev.theme;el('auth').hidden=true;el('station').hidden=false;el('exit').textContent=role==='admin'?'خروج المشرف':'خروج';el('exit').hidden=false;el('notice').textContent=''}
el('signin').onsubmit=async e=>{e.preventDefault();try{if(!db)throw Error('أكمل إعداد الاتصال');const {error}=await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)));if(error)throw error;await enter()}catch(err){el('notice').textContent=err.message}};
el('exit').onclick=async()=>{await stop();await db.auth.signOut();location.reload()};
(async()=>{try{if(!db)throw Error('أكمل إعداد الاتصال في config.js');if((await db.auth.getSession()).data.session)await enter()}catch(e){el('notice').textContent=e.message}})();

function clock(){const now=new Date();el('day').textContent=now.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh'});el('clock').textContent=now.toLocaleTimeString('ar-SA-u-nu-latn',{timeZone:'Asia/Riyadh'});}
clock();setInterval(clock,1000);
// Keep the already authenticated data path warm so the scan result is not delayed after idle time.
setInterval(()=>{if(active&&!locked)void rpc('wp_info',{ev:eventKey}).catch(()=>{})},30000);
