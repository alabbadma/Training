const el=id=>document.getElementById(id),eventKey=new URLSearchParams(location.search).get('event');
let reader,locked=false,starting=false,facing='user',audio;
function board(kind,title,detail=''){el('camera').hidden=true;const b=el('board');b.hidden=false;b.className=kind;b.offsetWidth;b.classList.add('flash');b.querySelector('strong').textContent=title;b.querySelector('span').textContent=detail}
function tone(kind){if(!audio)return;const osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=kind==='green'?820:kind==='orange'?530:280;gain.gain.setValueAtTime(.09,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.2)}
async function stop(){if(reader?.isScanning)await reader.stop()}
async function result(code){if(locked)return;locked=true;
try{await stop();let r=await rpc('wp_scan',{event_key:eventKey,code,approve:false});
if(r.confirm){if(confirm('اعتماد الانصراف المبكر لـ '+r.name+'؟'))r=await rpc('wp_scan',{event_key:eventKey,code,approve:true});else r={kind:'orange',message:'تم إلغاء الانصراف المبكر',name:r.name}}
board(r.kind,r.message,[r.name,r.time].filter(Boolean).join(' · '));tone(r.kind)}
catch(e){board('red','تعذّر تأكيد التسجيل',e.message)}finally{locked=false;el('scan').disabled=false}}
async function start(){if(locked||starting)return;starting=true;el('scan').disabled=true;
try{const Audio=window.AudioContext||window.webkitAudioContext;if(Audio){audio??=new Audio();audio.resume().catch(()=>{})}await stop();el('board').hidden=true;el('camera').hidden=false;reader??=new Html5Qrcode('camera',{formatsToSupport:[Html5QrcodeSupportedFormats.QR_CODE],verbose:false});
const open=()=>reader.start({facingMode:facing},{fps:14,aspectRatio:4/3},result,()=>{});try{await open()}catch{facing=facing==='user'?'environment':'user';await open()}}
catch(e){board('red','تعذّر تشغيل الكاميرا','اسمح باستخدام الكاميرا ثم اضغط مسح جديد');el('scan').disabled=false}finally{starting=false}}
el('scan').onclick=start;el('flip').onclick=async()=>{if(locked||starting)return;facing=facing==='user'?'environment':'user';await start()};
async function enter(){if(!['admin','scanner'].includes(await rpc('wp_role')))throw Error('يلزم حساب مشرف معتمد');const ev=await rpc('wp_info',{ev:eventKey});if(!ev)throw Error('الورشة غير مفعلة');el('title').textContent=document.title=ev.title;el('title').style.color=ev.theme;el('auth').hidden=true;el('station').hidden=false;el('notice').textContent=''}
el('signin').onsubmit=async e=>{e.preventDefault();try{if(!db)throw Error('أكمل إعداد الاتصال');const {error}=await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)));if(error)throw error;await enter()}catch(err){el('notice').textContent=err.message}};
el('exit').onclick=async()=>{await stop();await db.auth.signOut();location.reload()};
(async()=>{try{if(!db)throw Error('أكمل إعداد الاتصال في config.js');if((await db.auth.getSession()).data.session)await enter()}catch(e){el('notice').textContent=e.message}})();

function clock(){const now=new Date();el('day').textContent=now.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh'});el('clock').textContent=now.toLocaleTimeString('ar-SA-u-nu-latn',{timeZone:'Asia/Riyadh'});}
clock();setInterval(clock,1000);
