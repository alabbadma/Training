import {kinds,defaults,checkSpec} from './form-core.mjs';
import {get,event,type,text,control,check,action,edge} from './forms-ui.mjs';
let s,info,open,cardOpen;const root=get('app'),opts=a=>a.map(x=>[x,x]),name=type==='evaluate'?'تقييم البرنامج':'التسجيل في الورشة';
function draw(){root.replaceChildren();const settings=text('section','');root.append(settings);check(settings,'استقبال الردود',open,v=>open=v);check(settings,'إتاحة استخراج البطاقات لهذه الورشة',cardOpen,v=>cardOpen=v);
check(settings,'ربط التقييم بالمشارك عبر الهوية',s.linked,v=>{s.linked=v;if(type==='evaluate'&&v&&!s.fields.some(q=>q.bind==='nid'))s.fields.unshift({...defaults('register').fields[1]});if(type==='evaluate'&&!v)s.fields=s.fields.filter(q=>q.bind!=='nid');draw()});if(type==='register')settings.lastChild.remove();
control(settings,'نطاق البريد المسموح (اتركه فارغًا للتسجيل العام)',s.domain,v=>s.domain=v.trim().toLowerCase().replace(/^@/,''));control(settings,'رسالة نجاح الإرسال',s.message,v=>s.message=v);
check(settings,'إرسال تأكيد بالبريد',s.mail,v=>{s.mail=v;if(v&&!s.fields.some(q=>q.bind==='email'))s.fields.unshift({...defaults('register').fields[2]});draw()});if(s.mail){control(settings,'عنوان البريد',s.subject,v=>s.subject=v);const bodyLabel=text('label','نص البريد');const area=document.createElement('textarea');area.rows=6;area.value=s.body;area.oninput=()=>s.body=area.value;bodyLabel.append(area);settings.append(bodyLabel);settings.append(text('small','المتغيرات: {{الورشة}}، {{البطاقة}}، '+s.fields.filter(q=>q.kind!=='file').map(q=>'{{'+q.id+'}}').join('، ')))}
 const styleBox=text('section','');styleBox.append(text('h2','مظهر نموذج المتدرب'));root.append(styleBox);
 control(styleBox,'الثيم',s.look||'classic',v=>s.look=v,[['classic','أبيض كلاسيكي'],['tinted','ملوّن بلون الورشة'],['cards','بطاقات فضية']]);
 control(styleBox,'شكل الحقول',s.shape||'soft',v=>s.shape=v,[['soft','زوايا ناعمة'],['square','مستطيل'],['line','خط سفلي']]);
 control(styleBox,'عرض الحقول',s.width||'medium',v=>s.width=v,[['small','مختصر'],['medium','متوسط'],['wide','واسع']]);
 s.pages.forEach((pg,p)=>{const box=text('section','');root.append(box);control(box,'عنوان الصفحة '+(p+1),pg,v=>s.pages[p]=v);for(const q of s.fields.filter(x=>x.page===p)){const a=text('article','');box.append(a);control(a,'عنوان السؤال',q.label,v=>q.label=v);
const ix=s.fields.indexOf(q);
 action(a,'إدراج سؤال قبله',()=>{s.fields.splice(ix,0,{id:'q'+crypto.randomUUID().slice(0,8),label:'سؤال جديد',page:p,kind:'radio',options:['الخيار الأول','الخيار الثاني'],required:false});draw()});
 for(const [offset,label] of [[-1,'تقديم السؤال'],[1,'تأخير السؤال']]){
 const other=s.fields[ix+offset];if(other?.page===p)action(a,label,()=>{[s.fields[ix],s.fields[ix+offset]]=[other,q];draw()})}
 control(a,'صفحة السؤال',q.page,v=>{q.page=Number(v);s.fields.sort((a,b)=>a.page-b.page);draw()},s.pages.map((x,i)=>[i,x]));
 control(a,'نوع الإجابة',q.kind,v=>{
 if(q.bind&&v!==q.kind){const original={...defaults('register').fields.find(x=>x.bind===q.bind),page:p};q.id='q'+crypto.randomUUID().slice(0,8);delete q.bind;s.fields.splice(s.fields.lastIndexOf(s.fields.filter(f=>f.page===p).at(-1))+1,0,original)}
 q.kind=v;q.options??=['الخيار الأول'];q.scale??=5;q.ext??=['pdf'];q.mb??=2;q.maxFiles??=1;delete q.routeValue;delete q.routes;draw()},Object.entries(kinds));
 if(q.bind)a.append(text('small','بيانات المشارك · تغيير النوع يحوّل هذا السؤال إلى سؤال مستقل ويضيف حقل المشارك في نهاية الصفحة.'));
control(a,'تلميح للمشارك',q.hint,v=>q.hint=v);if(!q.bind)check(a,'إجابة مطلوبة',q.required,v=>q.required=v);
if(q.kind==='number'&&q.bind!=='nid')control(a,'عدد الخانات بالضبط (0 لأي عدد)',q.length||0,v=>q.length=Math.max(0,Number(v)||0));
if(['stars','heart','thumb'].includes(q.kind))control(a,'درجات المقياس',q.scale,v=>q.scale=+v,opts([2,3,4,5]));
if(['select','radio','multi'].includes(q.kind))control(a,'الخيارات مفصولة بعلامة |',(q.options||[]).join('|'),v=>q.options=[...new Set(v.split('|').map(x=>x.trim()).filter(Boolean))]);
if(q.kind==='file'){for(const ext of ['pdf','jpg','jpeg','png'])check(a,ext,q.ext?.includes(ext),v=>{q.ext=(q.ext||[]).filter(x=>x!==ext);if(v)q.ext.push(ext)});control(a,'حد الملف بالميغابايت',q.mb,v=>q.mb=+v,opts([1,2,3,4,5]));control(a,'أقصى عدد ملفات',q.maxFiles,v=>q.maxFiles=+v,opts([1,2,3,4,5]))}
if(!q.bind){const prior=s.fields.slice(0,s.fields.indexOf(q)).filter(x=>['select','radio','multi'].includes(x.kind));control(a,'إظهار السؤال بشرط',q.when||'',v=>{q.when=v;q.equals='';draw()},[['','دائمًا'],...prior.map(x=>[x.id,x.label])]);if(q.when)control(a,'عند الإجابة',q.equals,v=>q.equals=v,[['','اختر'],...opts(s.fields.find(x=>x.id===q.when)?.options||[])]);
action(a,'حذف السؤال',()=>{s.fields=s.fields.filter(x=>x!==q);draw()})}
const targets=[['','متابعة المسار العام'],...s.pages.flatMap((x,i)=>i>p?[[String(i),x]]:[]),['end','إنهاء النموذج']];
 control(a,'بعد الإجابة عن هذا السؤال',q.after||'',v=>q.after=v,targets);
 if(q.routeValue){a.append(text('small','مسار محفوظ عند نهاية الصفحة: '+q.routeValue));action(a,'تحرير المسار المحفوظ',()=>{(q.routes??=[]).push({value:q.routeValue,target:String(q.target)});delete q.routeValue;draw()})}
 const choices=['radio','multi','select'].includes(q.kind)?q.options:['stars','heart','thumb'].includes(q.kind)?Array.from({length:q.scale},(_,i)=>String(i+1)):null;
 if(q.kind!=='file'){
 for(const r of q.routes||[]){control(a,'إذا كانت الإجابة',r.value,v=>r.value=v,choices?[['','اختر'],...opts(choices)]:null);control(a,'انتقل إلى',r.target,v=>r.target=v,targets.slice(1));action(a,'حذف شرط الانتقال',()=>{q.routes=q.routes.filter(x=>x!==r);draw()})}
 action(a,'إضافة مسار حسب الإجابة',()=>{(q.routes??=[]).push({value:choices?.[0]||'',target:'end'});draw()})}
 }
 const nextPages=[['','الصفحة التالية'],...s.pages.flatMap((x,i)=>i>p?[[String(i),x]]:[]),['end','إنهاء النموذج']];
 control(box,'بعد انتهاء الصفحة',s.pageNext?.[p]||'',v=>{(s.pageNext??={})[p]=v},nextPages);
action(box,'إضافة سؤال',()=>{s.fields.push({id:'q'+crypto.randomUUID().slice(0,8),kind:'text',label:'سؤال جديد',page:p,required:false});s.fields.sort((a,b)=>a.page-b.page);draw()})});
const tools=text('section','');root.append(tools);action(tools,'إضافة صفحة',()=>{s.pages.push('صفحة '+(s.pages.length+1));draw()});
action(tools,'حفظ النموذج والإعدادات',async()=>{checkSpec(s,type);await rpc('wp_saveform',{ev:event,typ:type,spec:s,opened:open});await rpc('wp_cardswitch',{ev:event,enabled:cardOpen});get('notice').textContent='تم الحفظ'});
action(tools,'معاينة التصميم',()=>{sessionStorage.setItem('wp-preview',JSON.stringify({s,info,event,type}));location.href=link()+'&preview=1'});
action(tools,'نسخ رابط النموذج',async()=>{await navigator.clipboard.writeText(link());get('notice').textContent='تم نسخ الرابط'});action(tools,'تحميل QR باسم الورشة',qr);action(tools,'عرض الردود والتصدير',responses);
const out=text('section','');out.id='responses';out.hidden=true;root.append(out);const home=text('a','العودة للورش');home.href='index.html';root.append(home)}
function link(){const u=new URL('form.html',location.href);u.searchParams.set('event',event);u.searchParams.set('type',type);return u.href}
function qr(){const c=document.createElement('canvas');c.width=640;c.height=770;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,640,770);g.textAlign='center';g.direction='rtl';g.fillStyle=info.theme;g.font='bold 32px Tahoma';g.fillText(info.title,320,55,600);g.font='24px Tahoma';g.fillText(name,320,110);const qr=new (require('./index'))(-1,0);qr.addData(link());qr.make();const n=qr.getModuleCount(),step=Math.floor(540/(n+8));g.fillStyle='black';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))g.fillRect(Math.floor((640-n*step)/2)+k*step,180+r*step,step,step);const a=document.createElement('a');a.href=c.toDataURL();a.download=name+'-'+info.title+'.png';a.click()}
async function responses(){const data=[];for(;;){const batch=await rpc('wp_responses',{event_key:event,kind:type,skip_rows:data.length});data.push(...batch);if(batch.length<100)break}
const box=get('responses');box.hidden=false;box.replaceChildren(text('h2','الردود · '+data.length));const ids=[...new Set(data.flatMap(r=>Object.keys(r.labels)))],labels=Object.assign({},...data.map(r=>r.labels));const values=v=>Array.isArray(v)?v.map(f=>typeof f==='object'?f.name:f).join('، '):String(v??'');
action(box,'تنزيل الردود Excel',()=>{const rows=[['تاريخ الإرسال','البريد',...ids.map(k=>labels[k])],...data.map(r=>[r.created,r.status,...ids.map(k=>values(r.answers[k]))])];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'الردود');XLSX.writeFile(wb,name+'.xlsx')});
for(const r of data){const a=text('article','');box.append(a);a.append(text('small',r.created+' · '+r.status));for(const [k,v] of Object.entries(r.answers)){a.append(text('p',r.labels[k]+' — '+values(v)));if(Array.isArray(v))for(const f of v.filter(x=>x?.path))action(a,'تنزيل '+f.name,async()=>{const w=window.open('','_blank');try{const res=await edge({action:'file',path:f.path});if(w)w.location=res.url;else location.href=res.url}catch(e){w?.close();throw e}})}
if(r.status==='بانتظار الإرسال')action(a,'إعادة إرسال التأكيد',async()=>{await edge({action:'retry',id:r.id});await responses()})}box.scrollIntoView()}
try{if(await rpc('wp_role')!=='admin')throw Error('سجّل الدخول من لوحة الإدارة');info=await rpc('wp_form',{ev:event,typ:type});s=info.spec||defaults(type);if(new URLSearchParams(location.search).has('resume')){const draft=JSON.parse(sessionStorage.getItem('wp-preview')||'null');if(draft?.event===event&&draft?.type===type)s=draft.s}
open=!!info.open;cardOpen=info.cards;get('heading').textContent=name;get('sub').textContent=info.title;draw()}catch(e){get('notice').textContent=e.message}
