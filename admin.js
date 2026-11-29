const el=id=>document.getElementById(id),form=el('create'),f=form.elements;
let rows=[],selection=null,reportRows=[],currentWorkshop=null,posterFile=null;
function inform(s){el('notice').textContent=s}
function task(fn){return async e=>{e?.preventDefault();const btn=e?.submitter||e?.currentTarget;if(btn?.tagName==='BUTTON')btn.disabled=true;try{inform('');await fn(e)}catch(err){inform(err.message)}finally{if(btn?.tagName==='BUTTON')btn.disabled=false}}}
function button(parent,label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=task(fn);parent.append(b)}
function url(page,id){const u=new URL(page,location.href);u.searchParams.set('event',id);return u.href}
const params=new URLSearchParams(location.search), view=params.get('view')||'create';
function route(view,id){const u=new URL('index.html',location.href);u.searchParams.set('view',view);if(id)u.searchParams.set('event',id);return u.href}
function navLink(parent,label,href){const a=document.createElement('a');a.className='btn';a.textContent=label;a.href=href;parent.append(a)}
function compactEvent(id){const hex=id.replaceAll('-',''),bytes=[];for(let i=0;i<hex.length;i+=2)bytes.push(parseInt(hex.slice(i,i+2),16));return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
function publicWorkshopLinks(id){const code=compactEvent(id),base=String(window.WORKSHOPS?.url||'').replace(/\/$/,'');return {register:base?base+'/functions/v1/workshop-form/share?event='+encodeURIComponent(id):new URL('r.html?v=19#'+code,location.href).href,pass:url('pass.html',id),kiosk:url('kiosk.html',id)}}
let shareDialog;
async function shortenShareLink(longUrl){
 const {data,error}=await db.functions.invoke('workshop-form',{body:{action:'shorten',url:longUrl}});
 if(error)throw Error('تعذّر اختصار الرابط');
 if(data?.error)throw Error(data.error);
 if(!/^https?:\/\//.test(data?.url||''))throw Error('لم تُرجع خدمة الاختصار رابطًا صالحًا');
 return data.url;
}
async function edgeAction(body){
 const {data,error}=await db.functions.invoke('workshop-form',{body});
 if(error)throw Error(data?.error||'تعذّر تنفيذ العملية');
 if(data?.error)throw Error(data.error);return data;
}
function fileBase64(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('تعذّر قراءة البروشور'));reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.readAsDataURL(file)})}
async function uploadPoster(eventId){
 if(!posterFile)return;
 const data=await fileBase64(posterFile);await edgeAction({action:'upload-poster',event:eventId,file:{name:posterFile.name,size:posterFile.size,data}});posterFile=null;
}
async function posterUrl(event){
 if(!event.poster_path)return '';
 try{return (await edgeAction({action:'poster',event:event.id,path:event.poster_path})).url||''}catch{return ''}
}
async function showShareLinks(event){
 if(!shareDialog){
  shareDialog=document.createElement('dialog');shareDialog.className='share-dialog';
  shareDialog.innerHTML='<form method="dialog"><div class="dialog-head"><strong>روابط المشاركة</strong><button type="submit" aria-label="إغلاق">×</button></div><label>الرابط المطلوب<select><option value="register">رابط تسجيل المتدربين</option><option value="pass">رابط إظهار البطاقة للمتدرب</option><option value="kiosk">رابط كشك موظف الاستقبال</option></select></label><label class="short-option"><input type="checkbox" class="short-toggle"> اختصار رابط التسجيل</label><label>اضغط على الرابط لنسخه<input class="share-link" readonly dir="ltr"></label><small role="status"></small><button type="button" class="open-link">فتح الرابط</button></form>';
  document.body.append(shareDialog);
  const select=shareDialog.querySelector('select'),input=shareDialog.querySelector('.share-link'),short=shareDialog.querySelector('.short-toggle'),shortOption=shareDialog.querySelector('.short-option'),status=shareDialog.querySelector('small');
  const refresh=()=>{short.checked=false;shortOption.hidden=select.value!=='register';input.value=shareDialog.links[select.value];status.textContent=''};select.onchange=refresh;
  short.onchange=async()=>{
   if(!short.checked){input.value=shareDialog.links.register;status.textContent='';return}
   status.textContent='جارٍ اختصار الرابط…';short.disabled=true;
   try{shareDialog.shortLinks??={};input.value=shareDialog.shortLinks[shareDialog.eventId]??=await shortenShareLink(shareDialog.links.register);status.textContent='تم إنشاء الرابط المختصر'}
   catch(error){short.checked=false;input.value=shareDialog.links.register;status.textContent=error.message}
   finally{short.disabled=false}
  };
  input.onclick=async()=>{input.select();const copied=select.value==='register'?shareDialog.shareTitle+'\n'+input.value:input.value;await navigator.clipboard.writeText(copied);status.textContent=select.value==='register'?'تم نسخ عنوان المشاركة والرابط':'تم نسخ الرابط'};
  shareDialog.querySelector('.open-link').onclick=()=>window.open(input.value,'_blank','noopener');
  shareDialog.refresh=refresh;
 }
 shareDialog.eventId=event.id;shareDialog.shareTitle=await rpc('wp_share_title_get',{event_key:event.id})||event.title;shareDialog.links=publicWorkshopLinks(event.id);shareDialog.querySelector('strong').textContent='روابط مشاركة '+event.title;shareDialog.refresh();
 if(shareDialog.showModal)shareDialog.showModal();else shareDialog.setAttribute('open','');
}
const logoutButton=el('logout');
function navigationMenu(nav){
 nav.replaceChildren();nav.className='tab-navigation';
 const toggle=document.createElement('button'),menu=document.createElement('div');
 toggle.type='button';toggle.className='nav-toggle';toggle.textContent='☰';toggle.setAttribute('aria-label','فتح قائمة التبويبات');toggle.setAttribute('aria-expanded','false');
 menu.className='nav-menu';menu.hidden=true;nav.append(toggle,menu);
 toggle.onclick=()=>{menu.hidden=!menu.hidden;toggle.setAttribute('aria-expanded',String(!menu.hidden))};
 menu.onclick=()=>{menu.hidden=true;toggle.setAttribute('aria-expanded','false')};
 nav.onfocusout=e=>{if(!nav.contains(e.relatedTarget)){menu.hidden=true;toggle.setAttribute('aria-expanded','false')}};
 return menu;
}
async function load(){
 const items=await rpc('wp_events'),id=params.get('event'),event=items.find(e=>e.id===id);
 const nav=el('navigation'),navMenu=navigationMenu(nav),box=el('events');box.replaceChildren();el('newEvent').hidden=true;
 if(view!=='create')navLink(navMenu,'الرئيسية',route('create'));
 if(view!=='list')navLink(navMenu,'قائمة الورش',route('list'));
 if(view!=='create')navLink(navMenu,'رجوع',view==='list'?route('create'):view==='workshop'||!event?route('list'):route('workshop',id));
 logoutButton.textContent='خروج';navMenu.append(logoutButton);
 el('workshopList').hidden=!['list','workshop'].includes(view);
 el('editor').hidden=!['create','settings'].includes(view);el('details').hidden=true;
 if(view==='create'){el('editor').querySelector('h2').textContent='إنشاء ورشة';return}
 if(view==='list'){
  box.className='workshop-cards';
  for(const e of items){
   const card=document.createElement('article');card.className='workshop-card';card.tabIndex=0;card.setAttribute('role','link');card.setAttribute('aria-label','فتح إعدادات '+e.title);
   const cover=document.createElement('div');cover.className='workshop-cover';cover.style.setProperty('--workshop-theme',e.theme);cover.style.setProperty('--workshop-accent',e.accent);
   const fallback=document.createElement('strong');fallback.textContent=e.title;cover.append(fallback);
   const title=document.createElement('h3');title.textContent=e.title;const date=document.createElement('small');date.textContent=e.first_day+(e.first_day===e.last_day?'':' — '+e.last_day);
   const more=document.createElement('details');more.className='card-menu';const summary=document.createElement('summary');summary.textContent='⋮';summary.setAttribute('aria-label','خيارات '+e.title);const menu=document.createElement('div');
   const menuLink=(label,href)=>{const a=document.createElement('a');a.textContent=label;a.href=href;menu.append(a)};
   menuLink('تعديل الورشة',route('settings',e.id));menuLink('إدارة الورشة',route('workshop',e.id));
   const copy=document.createElement('button');copy.type='button';copy.textContent='نسخ نموذج التسجيل';copy.onclick=task(async()=>{if(!confirm('إنشاء نسخة جديدة من إعدادات الورشة ونموذج التسجيل فقط؟ لن تُنسخ الردود أو المشاركون أو البطاقات أو التقارير أو الروابط أو البروشور.'))return;const newId=await rpc('wp_duplicate_workshop',{event_key:e.id});location.assign(route('settings',newId))});menu.append(copy);
   const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='حذف الورشة';remove.onclick=task(async()=>{if(!confirm('سيتم حذف ورشة «'+e.title+'» نهائيًا مع جميع المشاركين والبطاقات والردود والحضور والانصراف والتقارير والمرفقات والروابط. هل تريد المتابعة؟'))return;if(!confirm('تأكيد أخير: لا يمكن التراجع عن حذف هذه الورشة.'))return;await edgeAction({action:'delete-workshop',event:e.id});card.remove();if(!box.children.length)box.textContent='لا توجد ورش بعد';inform('تم حذف الورشة وكل ما يتعلق بها')});menu.append(remove);more.append(summary,menu);
   card.append(cover,title,date,more);const open=()=>location.assign(route('settings',e.id));card.onclick=ev=>{if(!ev.target.closest('.card-menu'))open()};card.onkeydown=ev=>{if((ev.key==='Enter'||ev.key===' ')&&!ev.target.closest('.card-menu')){ev.preventDefault();open()}};box.append(card);
   posterUrl(e).then(src=>{if(!src)return;const img=document.createElement('img');img.alt='بروشور '+e.title;img.src=src;cover.replaceChildren(img)});
  }
  if(!items.length)box.textContent='لا توجد ورش بعد';return
 }
 if(!event){location.replace(route('list'));return}
 selection=id;currentWorkshop=event;document.querySelector('header h1').textContent=event.title;
 if(view==='workshop'){el('workshopList').querySelector('h2').textContent='إدارة الورشة';box.className='toolbar';
 for(const [v,label] of [['settings','إعدادات الورشة'],['participants','المتدربون'],['report','تقرير الحضور'],['trainers','المدربون']])navLink(box,label,route(v,id));
 for(const [kind,label] of [['register','إنشاء نموذج التسجيل'],['evaluate','إنشاء نموذج التقييم']]){
 const base=url('builder.html',id)+'&type='+kind;navLink(box,label,base);navLink(box,kind==='register'?'ردود التسجيل':'ردود التقييم',base+'&view=responses')}
 if(event.active){navLink(box,'إدارة كشك التحضير',url('kiosk.html',id)+'&admin=1');button(box,'روابط المشاركة',()=>showShareLinks(event))}
 else button(box,'تفعيل الورشة',async()=>{await rpc('wp_publish',{ev:id});await load()});return}
 if(view==='settings'){el('editor').querySelector('h2').textContent='إعدادات الورشة';el('visibility').hidden=false;dayTimes.load(event.day_times);
 for(const [key,col] of Object.entries({title:'title',first:'first_day',last:'last_day',opens:'opens',punctual:'punctual',closes:'closes',exit_start:'exit_start',exit_end:'exit_end',theme:'theme',accent:'accent'}))f[key].value=event[col]??'';
 f.share_title.value=await rpc('wp_share_title_get',{event_key:id})||'';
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
logoutButton.onclick=task(async()=>{await db.auth.signOut();location.reload()});
el('newEvent').onclick=()=>{el('editor').hidden=!el('editor').hidden};
function preview(){el('preview').textContent=f.title.value||'معاينة اسم الورشة';el('preview').style.background=f.theme.value;el('preview').style.borderBottom='5px solid '+f.accent.value;el('exitFields').hidden=!f.checkout.checked}
form.oninput=preview;preview();
el('poster').onchange=task(async()=>{const file=el('poster').files[0];if(!file)return;if(file.size>3*1048576)throw Error('حجم البروشور يجب ألا يتجاوز 3 MB');posterFile=file;const img=await createImageBitmap(file),c=document.createElement('canvas');c.width=c.height=80;const g=c.getContext('2d');g.drawImage(img,0,0,80,80);img.close();const data=g.getImageData(0,0,80,80).data,bins=new Map();for(let i=0;i<data.length;i+=4){const rgb=Array.from(data.slice(i,i+3));if(data[i+3]<128||Math.max(...rgb)-Math.min(...rgb)<45)continue;const k=rgb.map(x=>Math.min(255,Math.round(x/32)*32)).join(',');bins.set(k,(bins.get(k)||0)+1)}
const colors=[...bins.keys()].sort((a,b)=>bins.get(b)-bins.get(a)).map(x=>x.split(',').map(Number));if(!colors.length){inform('يمكن اختيار اللونين يدويًا لهذا البروشور');return}const main=colors[0],accent=colors.find(c=>c.reduce((s,v,i)=>s+Math.abs(v-main[i]),0)>170)||[231,157,54];const hex=c=>'#'+c.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');const scale=Math.min(1,96/(0.21*main[0]+0.72*main[1]+0.07*main[2]||1));f.theme.value=hex(main.map(x=>x*scale));f.accent.value=hex(accent);preview()});
el('excel').onchange=task(async()=>{rows=[];el('count').textContent='';const file=el('excel').files[0];if(!file)return;const wb=XLSX.read(await file.arrayBuffer());const all=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});const headers=all.shift()||[];for(const [id,regex] of [['ids',/هوية|السجل|national.?id/i],['names',/اسم|name/i]]){const s=el(id);s.replaceChildren();headers.forEach((v,i)=>s.add(new Option(v||'عمود '+(i+1),i)));s.selectedIndex=headers.findIndex(v=>regex.test(v))}rows=all.filter(r=>r.some(x=>String(x).trim()));el('count').textContent='عدد السجلات: '+rows.length});
function digits(s){return String(s).trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632)}
form.onsubmit=task(async()=>{if(rows.length&&(el('ids').selectedIndex<0||el('names').selectedIndex<0))throw Error('اختر ملف الأسماء وعمودي الهوية والاسم');const seen=new Set();const roster=rows.map((r,i)=>{const id=digits(r[el('ids').value]),name=String(r[el('names').value]||'').trim();if(!/^\d{10}$/.test(id)||!name||seen.has(id))throw Error('تحقق من بيانات السجل '+(i+1)+' أو تكراره');seen.add(id);return{id,name}});const settings=Object.fromEntries(new FormData(form));settings.day_times=dayTimes.values();settings.checkout=f.checkout.checked;settings.early=settings.checkout&&f.early.checked;if(settings.first>settings.last||settings.opens>settings.punctual||settings.punctual>settings.closes||(settings.checkout&&(settings.closes>settings.exit_start||settings.exit_start>settings.exit_end)))throw Error('راجع ترتيب التواريخ والأوقات');if(view==='settings'){settings.active=f.active.checked;settings.cards_open=f.cards_open.checked;await rpc('wp_edit_workshop',{event_key:selection,settings});await rpc('wp_share_title_set',{event_key:selection,share_title:settings.share_title});await uploadPoster(selection);document.querySelector('header h1').textContent=settings.title;inform('تم حفظ إعدادات الورشة');return}
const id=await rpc('wp_create',{settings,roster});await rpc('wp_share_title_set',{event_key:id,share_title:settings.share_title});await uploadPoster(id);location.assign(route('workshop',id))});
el('addition').onsubmit=task(async e=>{const data=Object.fromEntries(new FormData(e.target));await rpc('wp_add',{ev:selection,nid:digits(data.nid),fullname:data.fullname});e.target.reset();await refreshCandidates(selection);inform('تم اعتماد المشارك')});
const reportBox=el('report').parentElement;
const reportControls=document.createElement('div');
reportControls.className='report-tools';
reportControls.hidden=true;
reportBox.before(reportControls);
const style=document.createElement('style');
style.textContent=`
.report-tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0}
.report-tools label{display:inline-flex;align-items:center;gap:5px;margin:0}
.report-tools select{width:auto!important;max-width:100%;min-height:32px;padding:3px 7px;margin:0!important;font:inherit}
#report select{width:12rem!important;min-width:12rem;min-height:32px;padding:3px 7px;margin:0!important;font:inherit}
#report :is(td,th){padding:6px 5px}
#report thead tr:first-child th{vertical-align:middle}
#report thead tr:nth-child(2) th{font-size:.88em;background:#f3f8f6}
#report input[type=checkbox]{width:16px;height:16px;margin:0;vertical-align:middle;cursor:pointer}
.report-tools small{font-size:.8em}
.share-dialog{width:min(92vw,34rem);border:1px solid #b9ceca;border-radius:16px;padding:0;box-shadow:0 18px 60px #173c4240;color:#123f47}
.share-dialog::backdrop{background:#153f4655}.share-dialog form{padding:18px}.share-dialog .dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}.share-dialog .dialog-head strong{font-size:1.1rem}.share-dialog .dialog-head button{width:38px;height:38px;padding:0;margin:0;font-size:24px}.share-dialog .share-link{width:100%!important;direction:ltr;text-align:left;cursor:pointer;background:#f7faf9}.share-dialog .short-option{display:flex;align-items:center;gap:7px;font-weight:600}.share-dialog .short-option input{width:18px!important;height:18px;margin:0}.share-dialog small{display:block;min-height:1.6em;color:#376b5f}.share-dialog .open-link{margin:4px 0 0}
`;
document.head.append(style);
const operationLabels={
 arrive:'تسجيل الحضور أو تعديل وقته',
 absent:'تسجيل غياب يدوي',
 delete_arrival:'حذف الحضور وسجل الانصراف',
 leave:'تسجيل الانصراف أو تعديل وقته',
 undo_leave:'حذف الانصراف'
};
function attendanceOperations(row){
 return row.arrival_time
  ?[['arrive','تعديل وقت الحضور'],['absent','تسجيل غياب'],['delete_arrival','حذف الحضور']]
  :[['arrive','تسجيل حضور']];
}
function departureOperations(row){
 if(!currentWorkshop?.checkout||!row.arrival_time)return [];
 return row.departure_time
  ?[['leave','تعديل وقت الانصراف'],['undo_leave','حذف الانصراف']]
  :[['leave','تسجيل انصراف']];
}
function selectedAttendanceOperations(){
 const chosen=[...selectedReport].map(id=>rowViews.get(id)?.row).filter(Boolean);
 if(!chosen.length)return [];
 const present=chosen.filter(row=>row.arrival_time).length;
 if(present===0)return [['arrive','تسجيل حضور للمحددين']];
 if(present===chosen.length)return [['arrive','تعديل وقت حضور المحددين'],['absent','تسجيل غياب للمحددين'],['delete_arrival','حذف حضور المحددين']];
 return [['arrive','تسجيل أو تعديل حضور المحددين'],['absent','تسجيل غياب للمحددين'],['delete_arrival','حذف حضور المحددين']];
}
function selectedDepartureOperations(){
 const chosen=[...selectedReport].map(id=>rowViews.get(id)?.row).filter(Boolean);
 if(!chosen.length||!currentWorkshop?.checkout||chosen.some(row=>!row.arrival_time))return [];
 const departed=chosen.filter(row=>row.departure_time).length;
 if(departed===0)return [['leave','تسجيل انصراف للمحددين']];
 if(departed===chosen.length)return [['leave','تعديل وقت انصراف المحددين'],['undo_leave','حذف انصراف المحددين']];
 return [['leave','تسجيل أو تعديل انصراف المحددين'],['undo_leave','حذف انصراف المحددين']];
}
function fillOperationMenu(menu,title,options){
 const current=menu.value,signature=options.map(([value,label])=>value+'|'+label).join('\n');
 if(menu.dataset.signature===signature){menu.disabled=!options.length;return}
 menu.replaceChildren(new Option(title,''));
 for(const [value,label] of options)menu.add(new Option(label,value));
 menu.dataset.signature=signature;
 menu.disabled=!options.length;
 if(options.some(([value])=>value===current))menu.value=current;
}
function operationMenu(title,options=[]){
 const menu=document.createElement('select');menu.setAttribute('aria-label',title);
 fillOperationMenu(menu,title,options);
 return menu;
}
const dayPicker=document.createElement('select'),dayLabel=document.createElement('label');
dayLabel.append('اليوم',dayPicker);
const batchAttendance=operationMenu('تعديل حضور المحددين'),batchDeparture=operationMenu('تعديل انصراف المحددين'),reportNote=document.createElement('small');
reportNote.setAttribute('role','status');
reportControls.append(dayLabel,batchAttendance,batchDeparture,reportNote);
const selectedReport=new Set(),rowViews=new Map();
const columns=['اليوم','رقم الهوية','الاسم','وقت الحضور','حالة الحضور','مصدر الحضور','وقت الانصراف','حالة الانصراف','مصدر الانصراف'];
let records=[],allCheck,reportReady=false,reportVersion=0,savingReport=false;
function sourceLabel(source){return source==='manual'?'يدوي':source==='auto'?'آلي':'--'}
function valuesOf(row){return [row.event_day,row.national_id,row.fullname,row.arrival_time||'--:--',row.arrival_time?(row.arrived_late?'متأخر':'حاضر'):'غائب',sourceLabel(row.arrival_source),row.departure_time||'--:--',row.departure_time?(row.departed_early?'مبكر':'نظامي'):'لم يسجل',sourceLabel(row.departure_source)]}
function updateSelection(){
 if(!allCheck)return;
 allCheck.checked=rowViews.size>0&&selectedReport.size===rowViews.size;
 allCheck.indeterminate=selectedReport.size>0&&selectedReport.size<rowViews.size;
 fillOperationMenu(batchAttendance,'تعديل حضور المحددين',selectedAttendanceOperations());
 fillOperationMenu(batchDeparture,'تعديل انصراف المحددين',selectedDepartureOperations());
 batchAttendance.disabled=batchAttendance.disabled||!selectedReport.size||!reportReady||savingReport;
 batchDeparture.disabled=batchDeparture.disabled||!selectedReport.size||!reportReady||savingReport;
}
function renderDay(){
 const visible=records.filter(r=>r.event_day===dayPicker.value);
 const table=el('report');
 const ids=visible.map(r=>r.national_id);
 if(!allCheck||ids.length!==rowViews.size||ids.some((id,i)=>table.rows[i+2]?.dataset.id!==id)){
  table.replaceChildren();rowViews.clear();
  const head=table.createTHead(),header=head.insertRow(),subHeader=head.insertRow();
  allCheck=document.createElement('input');allCheck.type='checkbox';allCheck.setAttribute('aria-label','تحديد جميع متدربي اليوم');
  const addHeader=(content,rowSpan=2)=>{const th=document.createElement('th');th.rowSpan=rowSpan;if(content instanceof Node)th.append(content);else th.textContent=content;header.append(th)};
  addHeader(allCheck);addHeader('رقم الهوية');addHeader('الاسم');addHeader('الحضور');addHeader('تعديل الحضور');addHeader('الانصراف');addHeader('تعديل الانصراف');
  const status=document.createElement('th');status.colSpan=2;status.textContent='حالة التسجيل';header.append(status);
  for(const label of ['الحضور','الانصراف']){const th=document.createElement('th');th.textContent=label;subHeader.append(th)}
  allCheck.onchange=()=>{selectedReport.clear();for(const [id,v] of rowViews){v.check.checked=allCheck.checked;if(allCheck.checked)selectedReport.add(id)}updateSelection()};
  const body=table.createTBody();
  for(const id of ids){
   const tr=body.insertRow();tr.dataset.id=id;const check=document.createElement('input');check.type='checkbox';tr.insertCell().append(check);
   const identity=tr.insertCell(),name=tr.insertCell(),arrival=tr.insertCell(),attendanceCell=tr.insertCell(),departure=tr.insertCell(),departureCell=tr.insertCell(),arrivalSource=tr.insertCell(),departureSource=tr.insertCell();
   const attendanceMenu=operationMenu('تعديل الحضور'),departureMenu=operationMenu('تعديل الانصراف');attendanceCell.append(attendanceMenu);departureCell.append(departureMenu);
   const item={check,identity,name,arrival,departure,attendanceMenu,departureMenu,arrivalSource,departureSource,row:null};rowViews.set(id,item);
   attendanceMenu.onchange=()=>{const op=attendanceMenu.value;attendanceMenu.value='';void correctReport(op,[id])};
   departureMenu.onchange=()=>{const op=departureMenu.value;departureMenu.value='';void correctReport(op,[id])};
   check.onchange=()=>{if(check.checked)selectedReport.add(id);else selectedReport.delete(id);updateSelection()};
  }
 }
 for(const id of selectedReport)if(!rowViews.has(id))selectedReport.delete(id);
 for(const row of visible){const v=rowViews.get(row.national_id);v.row=row;v.check.checked=selectedReport.has(row.national_id);
  v.check.setAttribute('aria-label','تحديد '+row.fullname);v.identity.textContent=row.national_id;v.name.textContent=row.fullname;
  v.arrival.textContent=row.arrival_time?(row.arrival_time+' · '+(row.arrived_late?'متأخر':'حاضر')):'غائب';
  v.departure.textContent=row.departure_time?(row.departure_time+' · '+(row.departed_early?'مبكر':'نظامي')):'--:--';
  v.arrivalSource.textContent=sourceLabel(row.arrival_source);v.departureSource.textContent=sourceLabel(row.departure_source);
  fillOperationMenu(v.attendanceMenu,'تعديل الحضور',attendanceOperations(row));
  fillOperationMenu(v.departureMenu,row.arrival_time?'تعديل الانصراف':'لا يوجد حضور',departureOperations(row));
 }
 updateSelection();
}
async function fetchReport(){
 const version=++reportVersion,key=selection,data=[];
 for(;;){const page=await rpc('wp_report',{event_key:key,row_offset:data.length});data.push(...page);if(page.length<500)break}
 if(version!==reportVersion||key!==selection)return;
 const dates=[...new Set(data.map(r=>r.event_day))],previous=dayPicker.value;
 if(dates.join()!==Array.from(dayPicker.options,o=>o.value).join()){
  dayPicker.replaceChildren(...dates.map(d=>new Option(d,d)));
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  dayPicker.value=dates.includes(previous)?previous:dates.includes(today)?today:dates.at(-1)||'';
 }
 records=data;reportRows=[columns,...records.map(valuesOf)];reportReady=true;reportControls.hidden=false;
 el('refresh').textContent='تحديث';el('download').textContent='تنزيل Excel';el('download').hidden=false;renderDay()
}
async function correctReport(op,ids){
 if(!op||!ids.length||savingReport||!reportReady)return;
 const day=dayPicker.value,who=ids.length===1?rowViews.get(ids[0]).row.fullname:ids.length+' متدربين';
 const label=operationLabels[op];let time=null;
 if(op==='arrive'||op==='leave'){
  const row=ids.length===1?rowViews.get(ids[0]).row:null;
  const old=(op==='arrive'?row?.arrival_time:row?.departure_time)||'';
  const input=prompt(label+' — '+who+' — '+day+'\nأدخل الوقت الفعلي بتوقيت الرياض بنظام 24 ساعة (مثال 16:30)',old);
  if(input===null)return;
  time=input.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<'۰'?1632:1776))).replace(/^(\d):/,'0$1:');
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){alert('أدخل الوقت بصيغة 16:30');return}
 }else if(!confirm(label+' — '+who+' — '+day+'؟'))return;
 savingReport=true;updateSelection();
 try{
  await rpc('wp_correct_attendance',{event_key:selection,event_day:day,identities:ids,operation:op,actual_time:time});
  const scrollPosition={x:window.scrollX,y:window.scrollY};
  reportNote.textContent='حُفظ التعديل';await fetchReport();requestAnimationFrame(()=>window.scrollTo(scrollPosition.x,scrollPosition.y))
 }catch(e){reportNote.textContent=e.message;alert(e.message)}finally{savingReport=false;updateSelection()}
}
dayPicker.onchange=()=>{selectedReport.clear();reportNote.textContent='';renderDay()};
batchAttendance.onchange=()=>{const op=batchAttendance.value;batchAttendance.value='';void correctReport(op,[...selectedReport])};
batchDeparture.onchange=()=>{const op=batchDeparture.value;batchDeparture.value='';void correctReport(op,[...selectedReport])};
el('refresh').onclick=task(fetchReport);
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
