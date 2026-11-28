const el=id=>document.getElementById(id),form=el('create'),f=form.elements;
let rows=[],selection=null,reportRows=[];
function inform(s){el('notice').textContent=s}
function task(fn){return async e=>{e?.preventDefault();const btn=e?.submitter||e?.currentTarget;if(btn?.tagName==='BUTTON')btn.disabled=true;try{inform('');await fn(e)}catch(err){inform(err.message)}finally{if(btn?.tagName==='BUTTON')btn.disabled=false}}}
function button(parent,label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=task(fn);parent.append(b)}
function url(page,id){const u=new URL(page,location.href);u.searchParams.set('event',id);return u.href}
const params=new URLSearchParams(location.search), view=params.get('view')||'create';
function route(view,id){const u=new URL('index.html',location.href);u.searchParams.set('view',view);if(id)u.searchParams.set('event',id);return u.href}
function navLink(parent,label,href){const a=document.createElement('a');a.className='btn';a.textContent=label;a.href=href;parent.append(a)}
async function load(){
 const items=await rpc('wp_events'),id=params.get('event'),event=items.find(e=>e.id===id);
 const nav=el('navigation'),box=el('events');nav.replaceChildren();box.replaceChildren();el('newEvent').hidden=true;
 if(view!=='create')navLink(nav,'الرئيسية',route('create'));
 if(view!=='list')navLink(nav,'قائمة الورش',route('list'));
 if(view!=='create')navLink(nav,'رجوع',view==='list'?route('create'):view==='workshop'||!event?route('list'):route('workshop',id));
 el('workshopList').hidden=!['list','workshop'].includes(view);
 el('editor').hidden=!['create','settings'].includes(view);el('details').hidden=true;
 if(view==='create'){el('editor').querySelector('h2').textContent='إنشاء ورشة';return}
 if(view==='list'){for(const e of items){const a=document.createElement('article');navLink(a,e.title,route('workshop',e.id));a.append(document.createTextNode(' '+e.first_day+' — '+e.last_day));box.append(a)}if(!items.length)box.textContent='لا توجد ورش بعد';return}
 if(!event){location.replace(route('list'));return}
 selection=id;document.querySelector('header h1').textContent=event.title;
 if(view==='workshop'){el('workshopList').querySelector('h2').textContent='إدارة الورشة';box.className='toolbar';
 for(const [v,label] of [['settings','إعدادات الورشة'],['participants','المتدربون'],['report','تقرير الحضور'],['trainers','المدربون']])navLink(box,label,route(v,id));
 for(const [kind,label] of [['register','نموذج التسجيل'],['evaluate','نموذج التقييم']]){
 const base=url('builder.html',id)+'&type='+kind;navLink(box,label,base);navLink(box,kind==='register'?'ردود التسجيل':'ردود التقييم',base+'&view=responses')}
 if(event.active){navLink(box,'كشك التحضير',url('kiosk.html',id)+'&admin=1');navLink(box,'عرض البطاقة',url('pass.html',id)+'&admin=1');button(box,'نسخ رابط البطاقات',async()=>{await navigator.clipboard.writeText(url('pass.html',id));inform('تم نسخ الرابط')})}
 else button(box,'تفعيل الورشة',async()=>{await rpc('wp_publish',{ev:id});await load()});return}
 if(view==='settings'){el('editor').querySelector('h2').textContent='إعدادات الورشة';el('visibility').hidden=false;dayTimes.load(event.day_times);
 for(const [key,col] of Object.entries({title:'title',first:'first_day',last:'last_day',opens:'opens',punctual:'punctual',closes:'closes',exit_start:'exit_start',exit_end:'exit_end',theme:'theme',accent:'accent'}))f[key].value=event[col]??'';
 for(const key of ['checkout','early','active','cards_open'])f[key].checked=!!event[key];
 el('excel').closest('label').hidden=true;el('ids').closest('.grid').hidden=true;preview();dayTimes.render();return}
 const report=view==='report',participants=view==='participants';el('details').hidden=false;el('selected').textContent=report?'تقرير الحضور':participants?'المتدربون':'المدربون';
 candidates.hidden=!participants;el('addition').hidden=!participants;trainerPanel.hidden=view!=='trainers';
 el('refresh').hidden=!report;el('report').parentElement.hidden=!report;
 if(participants)await refreshCandidates(id);
 if(report)el('refresh').click();
 if(view==='trainers'){trainerPanel.open=true;await showTrainers(id)}
}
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
form.onsubmit=task(async()=>{if(rows.length&&(el('ids').selectedIndex<0||el('names').selectedIndex<0))throw Error('اختر ملف الأسماء وعمودي الهوية والاسم');const seen=new Set();const roster=rows.map((r,i)=>{const id=digits(r[el('ids').value]),name=String(r[el('names').value]||'').trim();if(!/^\d{10}$/.test(id)||!name||seen.has(id))throw Error('تحقق من بيانات السجل '+(i+1)+' أو تكراره');seen.add(id);return{id,name}});const settings=Object.fromEntries(new FormData(form));settings.day_times=dayTimes.values();settings.checkout=f.checkout.checked;settings.early=settings.checkout&&f.early.checked;if(settings.first>settings.last||settings.opens>settings.punctual||settings.punctual>settings.closes||(settings.checkout&&(settings.closes>settings.exit_start||settings.exit_start>settings.exit_end)))throw Error('راجع ترتيب التواريخ والأوقات');if(view==='settings'){settings.active=f.active.checked;settings.cards_open=f.cards_open.checked;await rpc('wp_edit_workshop',{event_key:selection,settings});document.querySelector('header h1').textContent=settings.title;inform('تم حفظ إعدادات الورشة');return}
const id=await rpc('wp_create',{settings,roster});location.assign(route('workshop',id))});
el('addition').onsubmit=task(async e=>{const data=Object.fromEntries(new FormData(e.target));await rpc('wp_add',{ev:selection,nid:digits(data.nid),fullname:data.fullname});e.target.reset();await refreshCandidates(selection);inform('تم اعتماد المشارك')});
const reportBox=el('report').parentElement;
const reportControls=document.createElement('section');
reportControls.hidden=true;
reportBox.before(reportControls);
reportControls.innerHTML='<label>يوم التحضير<select class="day"></select></label><div class="toolbar"><button type="button" class="all">تحديد الكل</button><button type="button" class="none">إلغاء التحديد</button></div><p class="count" aria-live="polite"></p><label>التعديل<select class="change"><option value="arrive">تسجيل حضور أو تعديل وقته</option><option value="absent">تسجيل غياب (حذف الحضور)</option><option value="leave">تسجيل انصراف أو تعديل وقته</option><option value="undo_leave">حذف الانصراف</option></select></label><label class="timeLabel">الوقت الفعلي بتوقيت الرياض<input class="time" type="time"></label><button type="button" class="apply">حفظ التعديل</button>';
const control=selector=>reportControls.querySelector(selector);
const selectedReport=new Set();
let records=[],savingReport=false,reportReady=false,reportGeneration=0;
const columns=['اليوم','رقم الهوية','الاسم','الحضور','الانصراف','حالة الحضور','حالة الانصراف'];
function valuesOf(row){
 return [row.event_day,row.national_id,row.fullname,row.arrival_time||'',row.departure_time||'',row.arrival_time?(row.arrived_late?'متأخر':'حاضر'):'غائب',row.departure_time?(row.departed_early?'مبكر':'نظامي'):''];
}
function dailyRows(){return records.filter(r=>r.event_day===control('.day').value)}
function updateControls(){
 const count=selectedReport.size;
 control('.count').textContent='المحددون '+count+' من '+dailyRows().length;
 control('.timeLabel').hidden=!['arrive','leave'].includes(control('.change').value);
 control('.apply').disabled=savingReport||!reportReady||!count;
}
function drawReport(){
 const table=el('report');table.replaceChildren();const header=table.insertRow();
 for(const label of ['تحديد',...columns,'تعديل فردي'])header.insertCell().textContent=label;
 for(const row of dailyRows()){
  const tr=table.insertRow(),check=document.createElement('input');check.type='checkbox';check.checked=selectedReport.has(row.national_id);check.setAttribute('aria-label','تحديد '+row.fullname);
  check.onchange=()=>{if(check.checked)selectedReport.add(row.national_id);else selectedReport.delete(row.national_id);updateControls()};
  tr.insertCell().append(check);for(const value of valuesOf(row))tr.insertCell().textContent=value;
  button(tr.insertCell(),'تعديل',()=>{selectedReport.clear();selectedReport.add(row.national_id);drawReport();control('.change').focus();reportControls.scrollIntoView({block:'center'})})
 }
 updateControls();
}
control('.day').onchange=()=>{selectedReport.clear();drawReport()};
control('.change').onchange=updateControls;
control('.all').onclick=()=>{for(const row of dailyRows())selectedReport.add(row.national_id);drawReport()};
control('.none').onclick=()=>{selectedReport.clear();drawReport()};
async function fetchReport(){
 const version=++reportGeneration,key=selection,data=[];
 reportReady=false;el('download').hidden=true;updateControls();
 for(;;){const page=await rpc('wp_report',{event_key:key,row_offset:data.length});data.push(...page);if(page.length<500)break}
 if(version!==reportGeneration||selection!==key)return;
 const day=control('.day'),previous=day.value;records=data;const dates=[...new Set(records.map(r=>r.event_day))];
 day.replaceChildren(...dates.map(date=>new Option(date,date)));
 if(dates.includes(previous))day.value=previous;
 const ids=new Set(dailyRows().map(r=>r.national_id));for(const id of selectedReport)if(!ids.has(id))selectedReport.delete(id);
 reportRows=[columns,...records.map(valuesOf)];reportReady=true;reportControls.hidden=false;drawReport();
 el('download').textContent='تنزيل Excel لجميع الأيام';el('download').hidden=false;
}
el('refresh').onclick=task(fetchReport);
control('.apply').onclick=task(async()=>{
 if(savingReport||!reportReady||!selectedReport.size)return;
 const day=control('.day').value,op=control('.change'),ids=[...selectedReport];
 const time=control('.timeLabel').hidden?null:control('.time').value;
 if(time==='')throw Error('أدخل الوقت الفعلي في يوم الورشة');
 if(!confirm(op.selectedOptions[0].text+' ليوم '+day+(time?' الساعة '+time:'')+' لعدد '+ids.length+'؟'))return;
 savingReport=true;
 try{
  await rpc('wp_correct_attendance',{event_key:selection,event_day:day,identities:ids,operation:op.value,actual_time:time});
  selectedReport.clear();inform('حُفظ التصحيح');
  await fetchReport();
 }finally{savingReport=false;queueMicrotask(updateControls)}
});
el('download').onclick=task(async()=>{await fetchReport();if(!reportReady)throw Error('حدّث التقرير وأعد المحاولة');const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(reportRows),'الحضور');XLSX.writeFile(wb,'تقرير-'+el('selected').textContent+'.xlsx')});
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
let revision=0,lastRows=[];
const selectedIds=new Set();
const selectButton=document.createElement('button'),removeButton=document.createElement('button');
actions.append(selectButton,removeButton);
function selectionStatus(){
 selectButton.textContent=lastRows.length&&selectedIds.size===lastRows.length?'إلغاء التحديد':'تحديد الكل';
 removeButton.textContent='حذف المحدد ('+selectedIds.size+')';removeButton.disabled=!selectedIds.size
}
selectButton.onclick=()=>{const all=lastRows.length===selectedIds.size;selectedIds.clear();if(!all)lastRows.forEach(r=>selectedIds.add(r.id));list.querySelectorAll('input[type=checkbox]').forEach(c=>c.checked=!all);selectionStatus()};
removeButton.onclick=task(async()=>{const ids=[...selectedIds];if(!ids.length||!confirm('حذف '+ids.length+' متدرب من هذه الورشة وإلغاء بطاقاتهم وحذف سجل حضورهم وانصرافهم؟ ستبقى الردود الأصلية محفوظة.'))return;
 const n=await rpc('wp_remove_participants',{event_key:selection,identities:ids});ids.forEach(id=>selectedIds.delete(id));await refreshCandidates(selection);inform('عدد المتدربين المحذوفين '+n)});
selectionStatus();
async function refreshCandidates(key){
 const version=++revision, rows=[];
 for(;;){const batch=await rpc('wp_candidates',{event_key:key,after_id:rows.at(-1)?.id||''});rows.push(...batch);if(batch.length<500)break}
 if(selection!==key||version!==revision)return;
 const table=document.createElement('table');
 lastRows=rows;const present=new Set(rows.map(r=>r.id));for(const id of selectedIds)if(!present.has(id))selectedIds.delete(id);selectionStatus();
 const header=table.insertRow();for(const label of ['تحديد','الاسم','الهوية','البطاقة'])header.insertCell().textContent=label;
 for(const row of rows){const tr=table.insertRow();const check=document.createElement('input');check.type='checkbox';check.setAttribute('aria-label','تحديد '+row.name);check.checked=selectedIds.has(row.id);check.onchange=()=>{if(check.checked)selectedIds.add(row.id);else selectedIds.delete(row.id);selectionStatus()};tr.insertCell().append(check);tr.insertCell().textContent=row.name;tr.insertCell().textContent=row.id;const cell=tr.insertCell();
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
 if(view!=='participants'||polling||document.hidden||!selection||el('details').hidden||el('desk').hidden)return;
 polling=true;try{await refreshCandidates(selection)}catch(e){summary.textContent=e.message}finally{polling=false}
},15000);
