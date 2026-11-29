import QrScanner from './qr-scanner.min.js';
import {FastKioskCache,sameResult} from './kiosk-cache.mjs';

const el=id=>document.getElementById(id),eventKey=new URLSearchParams(location.search).get('event');
const fastCache=new FastKioskCache(eventKey);
let reader,locked=false,starting=false,facing='user',audio,lastCode='',active=false,pendingScans=0,scanSequence=0;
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
 const scale=Math.min(1,640/width);
 return {x:Math.floor((vw-width)/2),y:Math.floor((vh-height)/2),width,height,
   downScaledWidth:Math.max(1,Math.round(width*scale)),downScaledHeight:Math.max(1,Math.round(height*scale))}
}
function buttons(){
 el('flip').disabled=locked||starting;
 el('scan').disabled=locked||starting;
}
function showResult(r){board(r.kind,r.message,[r.name,r.time].filter(Boolean).join(' · '));void tone(r.kind)}
async function refreshFastCache(){
 if(pendingScans)return false;
 try{const data=await rpc('wp_kiosk_cache',{event_key:eventKey});return fastCache.load(data)}catch{return false}
}
async function result({data:code}){
 if(!active||locked||starting||!code||lastCode===code)return;
 const sequence=++scanSequence;lastCode=code;locked=true;buttons();
 el('board').hidden=true;
 let local=null,approve=false;
 try{
   local=await fastCache.decide(code);
   if(local?.confirm){
    approve=confirm('اعتماد الانصراف المبكر لـ '+local.name+'؟');
    local=approve?{kind:'red',message:'تم تسجيل خروج مبكر',name:local.name,time:local.time}:{kind:'orange',message:'تم إلغاء الانصراف المبكر',name:local.name,time:''};
    if(!approve){showResult(local);return}
   }
   if(local){showResult(local);locked=false;buttons()}
   pendingScans++;
   const args={event_key:eventKey,code,approve:false};
   let r=await rpc('wp_scan',{...args,approve});
   if(r.confirm){
     if(confirm('اعتماد الانصراف المبكر لـ '+r.name+'؟'))r=await rpc('wp_scan',{...args,approve:true});
     else r={kind:'orange',message:'تم إلغاء الانصراف المبكر',name:r.name}
   }
   await fastCache.applyServer(code,r);
   if(sequence===scanSequence&&(!local||!sameResult(local,r)))showResult(r)
 }catch(e){if(sequence===scanSequence)showResult({kind:'red',message:'تعذّر تأكيد التسجيل',name:'',time:e.message});setTimeout(()=>void refreshFastCache(),600)}
 finally{pendingScans=Math.max(0,pendingScans-1);if(sequence===scanSequence){locked=false;buttons()}}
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
async function enter(){const ev=await rpc('wp_info',{ev:eventKey});if(!ev)throw Error('الورشة غير مفعلة');el('title').textContent=document.title=ev.title;el('title').style.color=ev.theme;await refreshFastCache();el('auth').hidden=true;el('station').hidden=false;el('exit').hidden=true;el('notice').textContent=''}
(async()=>{try{if(!db)throw Error('أكمل إعداد الاتصال في config.js');await enter()}catch(e){el('notice').textContent=e.message}})();

function clock(){const now=new Date();el('day').textContent=now.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh'});el('clock').textContent=now.toLocaleTimeString('ar-SA-u-nu-latn',{timeZone:'Asia/Riyadh'});}
clock();setInterval(clock,1000);
// Keep the already authenticated data path warm so the scan result is not delayed after idle time.
setInterval(()=>{if(active&&!locked)void rpc('wp_info',{ev:eventKey}).catch(()=>{})},30000);
// Refresh quietly; every scan is still verified by the shared server immediately.
setInterval(()=>{if(active&&!locked&&!pendingScans)void refreshFastCache()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshFastCache()});
