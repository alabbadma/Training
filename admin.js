const el=id=>document.getElementById(id),form=el('create'),f=form.elements;
let rows=[],selection=null,reportRows=[];
function inform(s){el('notice').textContent=s}
function task(fn){return async e=>{e?.preventDefault();const btn=e?.submitter||e?.currentTarget;if(btn?.tagName==='BUTTON')btn.disabled=true;try{inform('');await fn(e)}catch(err){inform(err.message)}finally{if(btn?.tagName==='BUTTON')btn.disabled=false}}}
function button(parent,label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=task(fn);parent.append(b)}
function url(page,id){const u=new URL(page,location.href);u.searchParams.set('event',id);return u.href}
async function load(){const items=await rpc('wp_events');el('events').replaceChildren();for(const event of items){const a=document.createElement('article'),h=document.createElement('h3');h.textContent=event.title;a.append(h,document.createTextNode(event.first_day+' — '+event.last_day+' · '+(event.active?'مفعّلة':'مسودة')),document.createElement('br'));
if(!event.active)button(a,'تفعيل الورشة',async()=>{await rpc('wp_publish',{ev:event.id});await load()});
else{button(a,'نسخ رابط البطاقات',async()=>{await navigator.clipboard.writeText(url('pass.html',event.id));inform('تم نسخ الرابط')});for(const [page,label] of [['kiosk.html','فتح كشك التحضير'],['pass.html','صفحة البطاقات']]){const link=document.createElement('a');link.className='btn';link.href=url(page,event.id);link.target='_blank';link.rel='noopener';link.textContent=label;a.append(link)}}
for(const [kind,title] of [['register','التسجيل'],['evaluate','التقييم']]){const l=document.createElement('a');l.className='btn';l.href=url('builder.html',event.id)+'&type='+kind;l.textContent=kind==='register'?'إنشاء نموذج تسجيل':title+' والردود';a.append(l)}
button(a,'المشاركون والتقرير',async()=>{selection=event.id;trainerPanel.open=false;trainerPanel.querySelector(".scroll").replaceChildren();trainerPanel.querySelector("input").value="";el('selected').textContent=event.title;el('details').hidden=false;el('report').replaceChildren();el('download').hidden=true;el('details').scrollIntoView();list.replaceChildren();summary.textContent='جارٍ تحميل المسجلين…';candidates.querySelector('input').value='';await refreshCandidates(event.id)});const bar=document.createElement('div');bar.className='toolbar';bar.append(...a.querySelectorAll('button,a.btn'));a.append(bar);el('events').append(a)}if(!items.length)el('events').textContent='لا توجد ورش بعد.'}
async function enter(){if(await rpc('wp_role')!=='admin')throw Error('يلزم حساب مدير.');await load();el('login').hidden=true;el('desk').hidden=false}
el('signin').onsubmit=task(async e=>{if(!db)throw Error('أكمل إعداد الاتصال في config.js');const v=new FormData(e.target);const {error}=await db.auth.signInWithPassword(Object.fromEntries(v));if(error)throw error;await enter()});
el('logout').onclick=task(async()=>{await db.auth.signOut();location.reload()});
el('newEvent').onclick=()=>{el('editor').hidden=!el('editor').hidden};
function preview(){el('preview').textContent=f.title.value||'معاينة اسم الورشة';el('preview').style.background=f.theme.value;el('preview').style.borderBottom='5px solid '+f.accent.value;el('exitFields').hidden=!f.checkout.checked}
form.oninput=preview;preview();
el('poster').onchange=task(async()=>{const file=el('poster').files[0];if(!file)return;const img=await createImageBitmap(file),c=document.createElement('canvas');c.width=c.height=80;const g=c.getContext('2d');g.drawImage(img,0,0,80,80);img.close();const data=g.getImageData(0,0,80,80).data,bins=new Map();for(let i=0;i<data.length;i+=4){const rgb=Array.from(data.slice(i,i+3));if(data[i+3]<128||Math.max(...rgb)-Math.min(...rgb)<45)continue;const k=rgb.map(x=>Math.min(255,Math.round(x/32)*32)).join(',');bins.set(k,(bins.get(k)||0)+1)}
const colors=[...bins.keys()].sort((a,b)=>bins.get(b)-bins.get(a)).map(x=>x.split(',').map(Number));if(!colors.length){inform('يمكن اختيار اللونين يدويًا لهذا البروشور');return}const main=colors[0],accent=colors.find(c=>c.reduce((s,v,i)=>s+Math.abs(v-main[i]),0)>170)||[231,157,54];const hex=c=>'#'+c.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');const scale=Math.min(1,96/(0.21*main[0]+0.72*main[1]+0.07*main[2]||1));f.theme.value=hex(main.map(x=>x*scale));f.accent.value=hex(accent);preview()});
el('excel').onchange=task(async()=>{rows=[];el('count').textContent='';const file=el('excel').files[0];if(!file)return;const wb=XLSX.read(await file.arrayBuffer());const all=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});const headers=all.shift()||[];for(const [id,regex] of [['ids',/هوية|السجل|national.?id/i],['names',/اسم|name/i]]){const s=el(id);s.replaceChildren();headers.forEach((v,i)=>s.add(new Option(v||'عمود '+(i+1),i)));s.selectedIndex=headers.findIndex(v=>regex.test(v))}rows=all.filter(r=>r.some(x=>String(x).trim()));el('count').textContent='عدد السجلات: '+rows.length});
function digits(s){return String(s).trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632)}
form.onsubmit=task(async()=>{if(rows.length&&(el('ids').selectedIndex<0||el('names').selectedIndex<0))throw Error('اختر ملف الأسماء وعمودي الهوية والاسم');const seen=new Set();const roster=rows.map((r,i)=>{const id=digits(r[el('ids').value]),name=String(r[el('names').value]||'').trim();if(!/^\d{10}$/.test(id)||!name||seen.has(id))throw Error('تحقق من بيانات السجل '+(i+1)+' أو تكراره');seen.add(id);return{id,name}});const settings=Object.fromEntries(new FormData(form));settings.checkout=f.checkout.checked;settings.early=settings.checkout&&f.early.checked;if(settings.first>settings.last||settings.opens>settings.punctual||settings.punctual>settings.closes||(settings.checkout&&(settings.closes>settings.exit_start||settings.exit_start>settings.exit_end)))throw Error('راجع ترتيب التواريخ والأوقات');await rpc('wp_create',{settings,roster});rows=[];form.reset();el('count').textContent='';preview();el('editor').hidden=true;await load();inform('حُفظت الورشة. اضغط تفعيل الورشة لإتاحة البطاقات.')});
el('addition').onsubmit=task(async e=>{const data=Object.fromEntries(new FormData(e.target));await rpc('wp_add',{ev:selection,nid:digits(data.nid),fullname:data.fullname});e.target.reset();await refreshCandidates(selection);inform('تم اعتماد المشارك')});
el('refresh').onclick=task(async()=>{const key=selection;const data=[];for(;;){const batch=await rpc('wp_report',{event_key:key,row_offset:data.length});data.push(...batch);if(batch.length<500)break;}if(key!==selection)return;reportRows=[['اليوم','رقم الهوية','الاسم','الحضور','الانصراف','حالة الحضور','حالة الانصراف'],...data.map(r=>[r.event_day,r.national_id,r.fullname,r.arrival_time||'',r.departure_time||'',!r.arrival_time?'غائب':r.arrived_late?'متأخر':'حاضر',r.departed_early?'مبكر':r.departure_time?'نظامي':''])];el('report').replaceChildren();reportRows.forEach(row=>{const tr=el('report').insertRow();row.forEach(v=>tr.insertCell().textContent=v)});el('download').hidden=false});
el('download').onclick=task(()=>{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(reportRows),'الحضور');XLSX.writeFile(wb,'تقرير-'+el('selected').textContent+'.xlsx')});
let recovering=new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
function showRecovery(){
 recovering=true;
 if(el('resetPassword'))return;
 el('desk').hidden=true;el('login').hidden=false;el('signin').hidden=true;
 el('login').querySelector('h2').textContent='تعيين كلمة مرور جديدة';
 const reset=document.createElement('form');reset.id='resetPassword';
 function field(label){const l=document.createElement('label'),i=document.createElement('input');l.textContent=label;i.type='password';i.required=true;i.minLength=8;i.autocomplete='new-password';l.append(i);reset.append(l);return i}
 const password=field('كلمة المرور الجديدة (8 خانات على الأقل)'),confirm=field('تأكيد كلمة المرور');const save=document.createElement('button');save.textContent='حفظ كلمة المرور';reset.append(save);el('login').append(reset);
 reset.onsubmit=task(async()=>{if(password.value!==confirm.value)throw Error('كلمتا المرور غير متطابقتين');const {error}=await db.auth.updateUser({password:password.value});if(error)throw error;await db.auth.signOut({scope:'local'});location.replace(location.pathname+'?password=updated')});
}
(async()=>{try{if(!db)throw Error('أكمل إعداد الاتصال في config.js');
 db.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY')showRecovery()});
 const {data,error}=await db.auth.getSession();if(error)throw error;
 if(recovering&&data.session){showRecovery();return}
 if(recovering){inform('تعذر فتح جلسة الاستعادة. اطلب رابطًا جديدًا.');return}
 if(data.session)await enter();
 else if(new URLSearchParams(location.search).get('password')==='updated')inform('تم تحديث كلمة المرور. يمكنك تسجيل الدخول الآن.')
}catch(e){inform(e.message)}})();

const trainerPanel=document.createElement('details');
trainerPanel.innerHTML='<summary>مدربو الورشة</summary><a href="Trainers.xlsx" download>تحميل قالب المدربين</a><label>ملف المدربين<input type="file" accept=".xlsx,.xls,.csv"></label><button type="button">استيراد المدربين</button><button type="button">عرض مدربي الورشة</button><div class="scroll"></div>';
el('details').append(trainerPanel);
async function showTrainers(key){
 const rows=[];for(;;){const page=await rpc('wp_trainers',{event_key:key,skip_rows:rows.length});rows.push(...page);if(page.length<500)break}
 if(key!==selection)return;
 const table=document.createElement('table');for(const values of [['المدرب','الهوية','البريد','الجوال'],...rows.map(r=>[r.full_name,r.identity_no,r.email,r.mobile])]){const tr=table.insertRow();for(const value of values)tr.insertCell().textContent=value}
 trainerPanel.querySelector('.scroll').replaceChildren(table);
}
trainerPanel.querySelectorAll('button')[1].onclick=task(()=>showTrainers(selection));
trainerPanel.querySelector('button').onclick=task(async()=>{
 const key=selection,file=trainerPanel.querySelector('input').files[0];if(!file)throw Error('اختر ملف المدربين');
 const {readSheet}=await import('./excel-tools.mjs');const {headers,rows}=await readSheet(file);
 const cols=['اسم المدرب','رقم الهوية','البريد الإلكتروني','رقم الجوال'].map(x=>headers.indexOf(x));
 if(cols[0]<0||cols[1]<0)throw Error('يلزم عمود اسم المدرب وعمود رقم الهوية');
 const seen=new Set(),roster=rows.map((r,i)=>{const [name,idRaw,email,mobile]=cols.map(c=>String(r[c]??'').trim());const id=digits(idRaw);
 if(!name||!/^\d{10}$/.test(id)||seen.has(id))throw Error('راجع صف المدربين '+(i+2));seen.add(id);return{name,id,email,mobile}});
 const count=await rpc('wp_import_trainers',{event_key:key,roster});if(key===selection){await showTrainers(key);inform('تم حفظ '+count+' من المدربين')}
});

const candidates=document.createElement('section');
candidates.innerHTML='<h3>اعتماد المتدربين وإصدار البطاقات</h3><label>استيراد متدربين من Excel (الأعمدة: الاسم، رقم الهوية)<input type="file" accept=".xlsx,.xls,.csv"></label><div class="toolbar"></div><p role="status"></p><div class="scroll"></div>';
el('addition').before(candidates);
const list=candidates.querySelector('.scroll'), summary=candidates.querySelector('p'),actions=candidates.querySelector('.toolbar');
let revision=0;
async function refreshCandidates(key){
 const version=++revision, rows=[];
 for(;;){const batch=await rpc('wp_candidates',{event_key:key,after_id:rows.at(-1)?.id||''});rows.push(...batch);if(batch.length<500)break}
 if(selection!==key||version!==revision)return;
 const table=document.createElement('table');
 const header=table.insertRow();for(const label of ['الاسم','الهوية','البطاقة'])header.insertCell().textContent=label;
 for(const row of rows){const tr=table.insertRow();tr.insertCell().textContent=row.name;tr.insertCell().textContent=row.id;const cell=tr.insertCell();
 if(row.approved)cell.textContent='معتمد';else button(cell,'اعتماد',async()=>{await rpc('wp_approve',{event_key:key,identity_no:row.id});await refreshCandidates(key)})}
 list.replaceChildren(table);summary.textContent='عدد المتدربين '+rows.length+' · بانتظار الاعتماد '+rows.filter(r=>!r.approved).length;
}
button(actions,'تحديث القائمة',()=>refreshCandidates(selection));
button(actions,'اعتماد الجميع',async()=>{const key=selection;if(!confirm('اعتماد جميع المتدربين المنتظرين في هذه الورشة؟'))return;const n=await rpc('wp_approve',{event_key:key,identity_no:null});await refreshCandidates(key);inform('عدد الاعتمادات الجديدة '+n)});
button(actions,'استيراد من Excel',async()=>{
 const key=selection,input=candidates.querySelector('input'),file=input.files[0];if(!file)throw Error('اختر ملف المتدربين');
 const {readSheet}=await import('./excel-tools.mjs');const {headers,rows}=await readSheet(file);
 const name=headers.findIndex(x=>['الاسم','اسم المتدرب','الاسم الكامل'].includes(x.trim())),id=headers.findIndex(x=>x.trim()==='رقم الهوية');
 if(name<0||id<0)throw Error('أضف عمودي الاسم ورقم الهوية إلى الصف الأول');
 const roster=rows.map((r,i)=>{const record={id:digits(String(r[id]??'').trim()),name:String(r[name]??'').trim()};if(!/^\d{10}$/.test(record.id)||!record.name||record.name.length>150)throw Error('راجع صف '+(i+2));return record});
 const count=await rpc('wp_candidates_import',{event_key:key,roster});await refreshCandidates(key);if(selection===key){input.value='';inform('تمت إضافة '+count+' إلى قائمة الانتظار')}
});
let polling=false;
setInterval(async()=>{
 if(polling||document.hidden||!selection||el('details').hidden||el('desk').hidden)return;
 polling=true;try{await refreshCandidates(selection)}catch(e){summary.textContent=e.message}finally{polling=false}
},15000);
