import {readSheet,optionList,questionList,importBox} from './excel-tools.mjs';
import {kinds,defaults,checkSpec} from './form-core.mjs';
import {get,event,type,text,control,check,action,edge} from './forms-ui.mjs';
let s,info,open,cardOpen;const root=get('app'),opts=a=>a.map(x=>[x,x]),name=type==='evaluate'?'تقييم البرنامج':'التسجيل في الورشة';
let focusQuestion='',optionPage=new Map();
function tiles(parent,current,select){
 const icons=['T','¶','#','@','◉','☑','▾','★','👍','♥','↥'];
 const grid=text('div','');grid.className='type-grid';parent.append(grid);
 Object.entries(kinds).forEach(([key,label],i)=>{const b=action(grid,'',()=>select(key));b.setAttribute('aria-pressed',String(key===current));b.append(text('span',icons[i]),text('small',label))});
}
function templateLink(parent,file,title){const link=text('a',title);link.href=file;link.download=file;parent.append(link)}
function draw(){
 const scroll=window.scrollY;
 const near=[...root.querySelectorAll('[data-question]')].find(n=>n.getBoundingClientRect().bottom>0);
 const previous=near&&[near.dataset.question,near.getBoundingClientRect().top];
 root.replaceChildren();const settings=text('section','');root.append(settings);check(settings,'استقبال الردود',open,v=>open=v);check(settings,'إتاحة استخراج البطاقات لهذه الورشة',cardOpen,v=>cardOpen=v);
check(settings,'ربط التقييم بالمشارك عبر الهوية',s.linked,v=>{s.linked=v;if(type==='evaluate'&&!v)s.fields.forEach(q=>{if(q.bind==='nid')delete q.bind});draw()});if(type==='register')settings.lastChild.remove();
control(settings,'نطاق البريد المسموح (اتركه فارغًا للتسجيل العام)',s.domain,v=>s.domain=v.trim().toLowerCase().replace(/^@/,''));control(settings,'رسالة نجاح الإرسال',s.message,v=>s.message=v);
check(settings,'إرسال تأكيد بالبريد',s.mail,v=>{s.mail=v;draw()});if(s.mail){
 const label=text('label','صورة مرفقة مع رسالة التأكيد (PNG أو JPEG حتى 500 KB)');
 const image=document.createElement('input');image.type='file';image.accept='image/png,image/jpeg';
 image.onchange=async()=>{const file=image.files[0];if(!file)return;
 try{if(file.size>500*1024)throw Error('اختر صورة أصغر من 500 KB');
 const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(file)});
 if(!data.startsWith('iVBORw0KGgo')&&!data.startsWith('/9j/'))throw Error('اختر صورة PNG أو JPEG');
 s.mailImage={filename:file.name.replace(/[^a-zA-Z0-9._ء-ي -]/g,'_'),content:data};draw()
 }catch(e){get('notice').textContent=e.message}};
 label.append(image);settings.append(label);
 if(s.mailImage){settings.append(text('small',s.mailImage.filename));action(settings,'إزالة المرفق',()=>{delete s.mailImage;draw()})}
 control(settings,'عنوان البريد',s.subject,v=>s.subject=v);const bodyLabel=text('label','نص البريد');const area=document.createElement('textarea');area.rows=6;area.value=s.body;area.oninput=()=>s.body=area.value;bodyLabel.append(area);settings.append(bodyLabel);settings.append(text('small','المتغيرات: {{الورشة}}، '+s.fields.filter(q=>q.kind!=='file').map(q=>'{{'+q.id+'}}').join('، ')))}
 action(settings,'جعل كل الأسئلة إجبارية',()=>{s.requireNew=true;for(const q of s.fields)q.required=true;draw();get('notice').textContent='تم تحديد جميع الأسئلة كإجبارية. احفظ التغييرات.'});
 const styleBox=text('section','');styleBox.append(text('h2','مظهر نموذج المتدرب'));root.append(styleBox);
 control(styleBox,'الثيم',s.look||'classic',v=>s.look=v,[['classic','أبيض كلاسيكي'],['tinted','ملوّن بلون الورشة'],['cards','بطاقات فضية']]);
 control(styleBox,'شكل الحقول',s.shape||'soft',v=>s.shape=v,[['soft','زوايا ناعمة'],['square','مستطيل'],['line','خط سفلي']]);
 control(styleBox,'عرض الحقول',s.width||'medium',v=>s.width=v,[['small','مختصر'],['medium','متوسط'],['wide','واسع']]);
 const mapping=text('details','');mapping.append(text('summary','ربط بيانات البطاقة والبريد'));settings.append(mapping);
 const needed=type==='register'?['name','nid','email']:[...(s.linked?['nid']:[]),...(s.mail?['email']:[])];
 for(const key of needed){
   const names={name:'اسم المشارك',nid:'رقم الهوية',email:'البريد الإلكتروني'};
   const compatible={name:['text','long','radio','select'],nid:['number'],email:['email']};
   const available=s.fields.filter(q=>compatible[key].includes(q.kind)&&(!q.bind||q.bind===key));
   control(mapping,names[key],s.fields.find(q=>q.bind===key)?.id||'',id=>{
     for(const q of s.fields){if(q.bind===key)delete q.bind;if(q.id===id){q.bind=key;q.required=true;delete q.when;if(key==='nid')q.length=10}}
     draw()
   },[['','اختر السؤال'],...available.map(q=>[q.id,q.label])]);
 }
 function pageDestinations(p){return [['','يكمل عادي'],...s.pages.flatMap((title,i)=>i>p?[[String(i),title]]:[]),['end','إنهاء النموذج']]}
 function addPage(branch,render=true){
   const title=prompt(branch?'اسم المسار الخاص':'اسم صفحة الأسئلة العامة')?.trim();
   if(!title)return;
   s.pages.push(title);
   (s.privatePages??=[])[s.pages.length-1]=branch;
   updateFlow();if(render)draw();return String(s.pages.length-1)
 }
 function updateFlow(){
   if(!s.privatePages)return;
   s.pageNext??={};
   for(let i=0;i<s.pages.length;i++){
     if(s.manualNext?.[i])continue;
     let n=i+1;while(n<s.pages.length&&s.privatePages[n])n++;
     s.pageNext[i]=n<s.pages.length?String(n):'end';
   }
 }
 function configure(q,kind){
   if(q.kind!==kind){
     const choice=k=>['select','multi','radio'].includes(k);
     if(!(choice(q.kind)&&choice(kind))){delete q.routes;delete q.routeValue}
     q.kind=kind;
     if(q.bind&&!({name:['text','long','radio','select'],email:['email'],nid:['number']}[q.bind]||[]).includes(kind))delete q.bind;
   }
   q.options??=['الخيار الأول','الخيار الثاني'];q.scale??=5;q.ext??=['pdf'];q.mb??=2;q.maxFiles??=1;
 }
 for(const [p,title] of s.pages.entries()){
   const box=text('section','');root.append(box);
   control(box,s.privatePages?.[p]?'اسم المسار الخاص':'عنوان الصفحة',title,v=>{s.pages[p]=v;draw()});
   if(s.privatePages?.[p])action(box,'حذف المسار',()=>{
     if(!confirm('حذف مسار «'+title+'» وأسئلته؟ ستتابع الإجابات المرتبطة به في المسار العام.'))return;
     const removed=new Set(s.fields.filter(q=>q.page===p).map(q=>q.id));
     const dest=t=>t==null||t===''||t==='end'?t:Number(t)===p?'':Number(t)>p?String(Number(t)-1):t;
     s.fields=s.fields.filter(q=>q.page!==p);
     for(const q of s.fields){if(q.page>p)q.page--;q.after=dest(q.after);q.target=dest(q.target);if(!q.target)delete q.routeValue;
       q.routes=(q.routes||[]).map(r=>({...r,target:dest(r.target)})).filter(r=>r.target);
       if(removed.has(q.when)){delete q.when;delete q.equals}}
     const next={},manual={};s.pages.forEach((_,i)=>{const target=dest(s.pageNext?.[i]);if(i!==p&&s.manualNext?.[i]&&target){const k=i>p?i-1:i;next[k]=target;manual[k]=true}});
     s.pageNext=next;s.manualNext=manual;s.pages.splice(p,1);s.privatePages.splice(p,1);updateFlow();draw()
   });
   for(const q of s.fields.filter(q=>q.page===p)){
     const card=text('article','');card.dataset.question=q.id;box.append(card);card.append(text('strong','السؤال '+(s.fields.indexOf(q)+1)));
     const handle=text('button','⠿  سحب السؤال');handle.type='button';handle.className='drag-handle';card.prepend(handle);
     handle.onpointerdown=e=>{
       if(e.button!==0)return;e.preventDefault();handle.setPointerCapture(e.pointerId);card.classList.add('moving');
       let target=null,after=false;
       function clear(){target?.classList.remove('drop-before','drop-after');target=null}
       handle.onpointermove=ev=>{clear();if(ev.clientY<65)window.scrollBy(0,-18);else if(ev.clientY>innerHeight-65)window.scrollBy(0,18);
         const n=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-question]');if(!n||n===card||n.parentElement!==box)return;
         target=n;const r=n.getBoundingClientRect();after=ev.clientY>r.top+r.height/2;n.classList.add(after?'drop-after':'drop-before')};
       function finish(move){const id=target?.dataset.question;clear();card.classList.remove('moving');handle.onpointermove=handle.onpointerup=handle.onpointercancel=null;
         if(!move||!id)return;const fields=s.fields.filter(x=>x!==q);fields.splice(fields.findIndex(x=>x.id===id)+Number(after),0,q);
         if(fields.some((x,i)=>x.when&&fields.findIndex(y=>y.id===x.when)>=i)){get('notice').textContent='يجب أن يسبق سؤال الشرط السؤال التابع له';return}
         s.fields=fields;focusQuestion=q.id;draw()}
       handle.onpointerup=()=>finish(true);handle.onpointercancel=()=>finish(false)
     };
     const head=text('div','');head.className='question-head';card.append(head);
     control(head,'السؤال',q.label,v=>q.label=v);
     const types=text('details','');types.append(text('summary','نوع الإجابة · '+kinds[q.kind]));head.append(types);tiles(types,q.kind,v=>{configure(q,v);focusQuestion=q.id;draw()});
     const more=text('details','');more.append(text('summary','المزيد'));
     const dests=pageDestinations(p);
     if(['multi','select','radio'].includes(q.kind)){
       if(q.kind==='select'){
 importBox(card,'استيراد خيارات من Excel',async(sheet,panel)=>{
 const columns=sheet.headers.map((h,i)=>[String(i),h||'عمود '+(i+1)]);
 let name=0,val=-1,caption='القيمة المرتبطة';
 control(panel,'عمود الاسم',0,v=>name=+v,columns);
 control(panel,'عمود القيمة المرتبطة',-1,v=>val=+v,[['-1','بدون ربط'],...columns]);
 control(panel,'عنوان القيمة الظاهر للمسجل',caption,v=>caption=v.trim()||'القيمة المرتبطة');
 action(panel,'استيراد القائمة',()=>{if(name===val)throw Error('اختر عمودين مختلفين');const imported=optionList(sheet.rows,name,val);
 if(q.options.length&&!confirm('استبدال خيارات هذا السؤال بالقائمة المستوردة؟'))return;
 Object.assign(q,imported,{pairLabel:caption});q.routes=(q.routes||[]).filter(r=>q.options.includes(r.value));if(!q.options.includes(q.routeValue))delete q.routeValue;optionPage.set(q.id,0);focusQuestion=q.id;draw()});
 });templateLink(card,'Options.xlsx','قالب الخيارات المرتبطة');}
 const start=Math.min(optionPage.get(q.id)||0,Math.max(0,Math.floor((q.options.length-1)/20)*20));
 if(q.options.length>20){card.append(text('small','عرض '+(start+1)+'–'+Math.min(start+20,q.options.length)+' من '+q.options.length));
 for(const [n,l] of [[start-20,'السابق'],[start+20,'التالي']])if(n>=0&&n<q.options.length)action(card,l,()=>{optionPage.set(q.id,n);focusQuestion=q.id;draw()})}
 for(const [i,value] of [...q.options.entries()].slice(start,start+20)){
         const row=text('div','');row.className='option-line';card.append(row);
         row.append(text('span',q.kind==='multi'?'☐':q.kind==='radio'?'◯':'▾'));
         control(row,'الخيار '+(i+1),value,val=>{
           const next=val.trim();if(!next||q.options.includes(next)&&next!==value){draw();return}
           q.options[i]=next;if(q.pairs)for(const pair of q.pairs)if(pair[0]===value)pair[0]=next;
           for(const r of q.routes||[])if(r.value===value)r.value=next;
           if(q.routeValue===value)q.routeValue=next;
           for(const child of s.fields)if(child.when===q.id&&child.equals===value)child.equals=next;
           draw()
         });
         const rule=q.routes?.find(r=>r.value===value);
         control(row,'بعد الإجابة',rule?.target||(q.routeValue===value?q.target:''),target=>{
           if(target==='new'){const dest=addPage(true,false);if(!dest){draw();return}target=dest}
           if(q.routeValue===value){delete q.routeValue;delete q.target}
           q.routes=(q.routes||[]).filter(r=>r.value!==value);
           if(target)q.routes.push({value,target});draw()
         },[...dests,['new','＋ إنشاء مسار خاص لهذه الإجابة']]);
         action(row,'حذف الخيار',()=>{q.options.splice(i,1);if(q.pairs)q.pairs=q.pairs.filter(pair=>pair[0]!==value);q.routes=(q.routes||[]).filter(r=>r.value!==value);if(q.routeValue===value)delete q.routeValue;draw()});
       }
       action(card,'＋ خيار',()=>{let n=q.options.length+1;while(q.options.includes('خيار '+n))n++;q.options.push('خيار '+n);draw()});
     }else{
       if(q.kind==='number'&&q.bind!=='nid')control(card,'عدد الخانات (0 لأي عدد)',q.length||0,v=>q.length=Math.max(0,parseInt(v)||0));
       if(['heart','stars','thumb'].includes(q.kind))control(card,'درجات المقياس',q.scale,v=>q.scale=+v,opts([2,3,4,5]));
       if(q.kind==='file'){for(const ext of ['pdf','png','jpg','jpeg'])check(card,ext,q.ext.includes(ext),v=>{q.ext=q.ext.filter(x=>x!==ext);if(v)q.ext.push(ext)});control(card,'حجم الملف MB',q.mb,v=>q.mb=+v,opts([1,2,3,4,5]));control(card,'عدد الملفات',q.maxFiles,v=>q.maxFiles=+v,opts([1,2,3,4,5]))}
       if(q.kind!=='file'){for(const r of q.routes||[]){control(more,'إذا كانت الإجابة',r.value,v=>r.value=v);control(more,'انتقل إلى',r.target,v=>r.target=v,dests.slice(1));action(more,'حذف الشرط',()=>{q.routes=q.routes.filter(x=>x!==r);draw()})}
       action(more,'شرط انتقال',()=>{(q.routes??=[]).push({value:'',target:'end'});draw()})}
     }
     if(!q.bind)check(card,'إجباري',q.required,v=>q.required=v);else card.append(text('small','إجباري · مرتبط ببيانات المشارك'));
     if(s.privatePages?.[p])control(card,'بعد سؤال المسار',q.resumeGeneral?'general':'inside',v=>q.resumeGeneral=v==='general',[['inside','يكمل في نفس المسار'],['general','يكمل عادي في النموذج العام']]);
     card.append(more);
     control(more,'التلميح',q.hint,v=>q.hint=v);
     control(more,'وجهة السؤال الافتراضية',q.after||'',v=>q.after=v,dests);
     control(more,'الصفحة',p,v=>{q.page=+v;s.fields.sort((a,b)=>a.page-b.page);draw()},s.pages.map((x,i)=>[i,x]));
     if(!q.bind){const prior=s.fields.slice(0,s.fields.indexOf(q)).filter(x=>['radio','multi','select'].includes(x.kind));control(more,'إظهار بشرط',q.when||'',v=>{q.when=v;q.equals='';draw()},[['','دائمًا'],...prior.map(x=>[x.id,x.label])]);if(q.when)control(more,'الإجابة المطلوبة',q.equals,v=>q.equals=v,[['','اختر'],...opts(s.fields.find(x=>x.id===q.when)?.options||[])])}
     for(const [step,label] of [[-1,'تقديم'],[1,'تأخير']]){const ix=s.fields.indexOf(q),other=s.fields[ix+step];if(other?.page===p)action(more,label,()=>{[s.fields[ix],s.fields[ix+step]]=[other,q];draw()})}
     action(more,'حذف السؤال',()=>{s.fields=s.fields.filter(x=>x!==q);draw()})
   }
   const addLabel=s.privatePages?.[p]?'إضافة سؤال مسار':'إضافة سؤال';
   const addTypes=text('details','');addTypes.append(text('summary','＋ '+addLabel));box.append(addTypes);tiles(addTypes,'',kind=>{if(!kind)return;const q={id:'q'+crypto.randomUUID().slice(0,8),label:'سؤال جديد',page:p,kind,required:!!s.requireNew};configure(q,kind);focusQuestion=q.id;s.fields.push(q);s.fields.sort((a,b)=>a.page-b.page);draw()});
   importBox(box,'استيراد أسئلة لهذه الصفحة من Excel',async(sheet,panel)=>{const batch=questionList(sheet,p);panel.append(text('p',batch.length+' سؤال'));action(panel,'إضافة الأسئلة',()=>{s.fields.push(...batch);s.fields.sort((a,b)=>a.page-b.page);focusQuestion=batch[0]?.id;draw()})});
   templateLink(box,'Questions.xlsx','تحميل قالب الأسئلة');
   if(!s.privatePages?.[p])control(box,'بعد نهاية الصفحة',s.manualNext?.[p]?s.pageNext[p]:'',v=>{(s.manualNext??={})[p]=!!v;(s.pageNext??={})[p]=v;updateFlow();draw()},pageDestinations(p));
 }
 const tools=text('section','');tools.className='toolbar';root.append(tools);action(tools,'＋ صفحة عامة',()=>addPage(false));action(tools,'＋ مسار خاص',()=>addPage(true));
action(tools,'حفظ النموذج والإعدادات',async()=>{if(needed.some(key=>!s.fields.some(q=>q.bind===key))){mapping.open=true;mapping.scrollIntoView();throw Error('حدّد الأسئلة من قسم ربط بيانات البطاقة والبريد')}checkSpec(s,type);await rpc('wp_saveform',{ev:event,typ:type,spec:s,opened:open});await rpc('wp_cardswitch',{ev:event,enabled:cardOpen});get('notice').textContent='تم الحفظ'});
action(tools,'معاينة التصميم',()=>{sessionStorage.setItem('wp-preview',JSON.stringify({s,info,event,type}));location.href=link()+'&preview=1'});
action(tools,'مشاركة رابط النموذج',shareDialog);action(tools,'تحميل QR باسم الورشة',qr);action(tools,'عرض الردود',()=>{const u=new URL(location.href);u.searchParams.set('view','responses');u.searchParams.set('from','builder');sessionStorage.setItem('wp-preview',JSON.stringify({s,info,event,type}));location.assign(u)});
const out=text('section','');out.id='responses';out.hidden=true;root.append(out);const home=text('a','العودة للورش');home.href='index.html?view=list';root.append(home);
 if(focusQuestion){const n=document.querySelector('[data-question="'+CSS.escape(focusQuestion)+'"]');focusQuestion='';n?.scrollIntoView({block:'nearest'})}
 else if(previous){const n=document.querySelector('[data-question="'+CSS.escape(previous[0])+'"]');if(n)window.scrollBy(0,n.getBoundingClientRect().top-previous[1]);else window.scrollTo(0,scroll)}
 else window.scrollTo(0,scroll);
}
function shareDialog(){
 const dlg=document.createElement('dialog');dlg.dir='rtl';dlg.style.cssText='width:min(92vw,520px);border:1px solid #c8d9d3;border-radius:16px;padding:20px';
 const key='wp-share:'+event+':'+type;
 let previous={};try{previous=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
 const title=text('h2','مشاركة رابط '+name);dlg.append(title);
 const titleBox=text('label','العنوان الذي يظهر في واتساب');const editor=document.createElement('input');editor.maxLength=150;editor.value=previous.title||s.shareTitle||info.title;titleBox.append(editor);dlg.append(titleBox);
 const field=document.createElement('input');field.readOnly=true;field.dir='ltr';field.style.width='100%';field.placeholder='يظهر الرابط هنا بعد نشر العنوان';field.onclick=()=>field.select();
 const hint=text('p','');hint.setAttribute('role','status');let short=false;
 function sync(){const ready=previous.title===editor.value.trim()&&previous.url;field.value=ready?previous.url+(short?'':'?workshop='+encodeURIComponent(previous.title)):'';copy.disabled=!ready}
 editor.oninput=()=>{hint.textContent='';sync()};
 action(dlg,'نشر عنوان المشاركة',async()=>{
   const wanted=editor.value.trim();if(!wanted){hint.textContent='اكتب عنوان المشاركة';return}
   editor.disabled=true;
   try{const {data,error}=await db.functions.invoke('workshop-share',{body:{event,type,title:wanted}});
    if(error){const details=await error.context?.json?.().catch(()=>null);throw Error(details?.error||error.message)}
    const url=new URL(data.url);if(url.origin!==location.origin)throw Error('راجع رابط الموقع المنشور');
    hint.textContent='جارٍ انتظار نشر صفحة العنوان على GitHub…';
    let ready=false;for(let i=0;i<25;i++){const page=await fetch(url,{cache:'no-store'});if(page.ok&&new DOMParser().parseFromString(await page.text(),'text/html').querySelector('meta[property="og:title"]')?.content===wanted){ready=true;break}await new Promise(resolve=>setTimeout(resolve,3000))}
    if(!ready)throw Error('GitHub ما زال ينشر الصفحة. اضغط نشر عنوان المشاركة بعد قليل.');
    previous={title:wanted,url:url.href};s.shareTitle=wanted;localStorage.setItem(key,JSON.stringify(previous));hint.textContent='الرابط جاهز للمشاركة';sync()
   }catch(e){hint.textContent=e.message}finally{editor.disabled=false}
 });
 dlg.append(field);check(dlg,'اختصار الرابط',false,v=>{short=v;sync()});
 const copy=action(dlg,'نسخ الرابط',async()=>{try{await navigator.clipboard.writeText(field.value);hint.textContent='تم نسخ الرابط'}catch{field.focus();field.select();hint.textContent='الرابط محدد للنسخ'}});sync();
 action(dlg,'إغلاق',()=>dlg.close());dlg.append(hint);dlg.onclose=()=>dlg.remove();document.body.append(dlg);dlg.showModal()
}
function shareLink(){
 
 const code=btoa(String.fromCharCode(...event.replace(/-/g,'').match(/../g).map(x=>parseInt(x,16)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 return new URL((type==='evaluate'?'e.html?':'r.html?')+code,location.href).href
}
function link(){const u=new URL('form.html',location.href);u.searchParams.set('event',event);u.searchParams.set('type',type);return u.href}
function qr(){const c=document.createElement('canvas');c.width=640;c.height=770;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,640,770);g.textAlign='center';g.direction='rtl';g.fillStyle=info.theme;g.font='bold 32px Tahoma';g.fillText(info.title,320,55,600);g.font='24px Tahoma';g.fillText(name,320,110);const qr=new (require('./index'))(-1,0);qr.addData(shareLink());qr.make();const n=qr.getModuleCount(),step=Math.floor(540/(n+8));g.fillStyle='black';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))g.fillRect(Math.floor((640-n*step)/2)+k*step,180+r*step,step,step);const a=document.createElement('a');a.href=c.toDataURL();a.download=name+'-'+info.title+'.png';a.click()}
async function responses(){const data=[];for(;;){const batch=await rpc('wp_responses',{event_key:event,kind:type,skip_rows:data.length});data.push(...batch);if(batch.length<100)break}
const box=get('responses');box.hidden=false;box.replaceChildren(text('h2','الردود · '+data.length));const ids=[...new Set(data.flatMap(r=>Object.keys(r.labels)))],labels=Object.assign({},...data.map(r=>r.labels));const values=v=>Array.isArray(v)?v.map(f=>typeof f==='object'?f.name:f).join('، '):String(v??'');
action(box,'تنزيل الردود Excel',()=>{const rows=[['تاريخ الإرسال','البريد',...ids.map(k=>labels[k])],...data.map(r=>[r.created,r.status,...ids.map(k=>values(r.answers[k]))])];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'الردود');XLSX.writeFile(wb,name+'.xlsx')});
for(const r of data){const a=text('article','');box.append(a);a.append(text('small',r.created+' · '+r.status));for(const [k,v] of Object.entries(r.answers)){a.append(text('p',r.labels[k]+' — '+values(v)));if(Array.isArray(v))for(const f of v.filter(x=>x?.path))action(a,'تنزيل '+f.name,async()=>{const w=window.open('','_blank');try{const res=await edge({action:'file',path:f.path});if(w)w.location=res.url;else location.href=res.url}catch(e){w?.close();throw e}})}
if(r.status==='بانتظار الإرسال')action(a,'إعادة إرسال التأكيد',async()=>{try{await edge({action:'retry',id:r.id});await responses()}catch(e){let notice=a.querySelector('[role=status]');if(!notice){notice=text('p','');notice.setAttribute('role','status');a.append(notice)}notice.textContent=e.message}})}box.scrollIntoView()}
try{if(await rpc('wp_role')!=='admin')throw Error('سجّل الدخول من لوحة الإدارة');info=await rpc('wp_form',{ev:event,typ:type});s=info.spec||defaults(type);if(new URLSearchParams(location.search).has('resume')){const draft=JSON.parse(sessionStorage.getItem('wp-preview')||'null');if(draft?.event===event&&draft?.type===type)s=draft.s}
if(!info.spec&&!new URLSearchParams(location.search).has('resume'))s.fields=[];
if(!s.manualNext)s.manualNext=Object.fromEntries(Object.entries(s.pageNext||{}).filter(([,v])=>v).map(([k])=>[k,true]));
open=!!info.open;cardOpen=info.cards;get('heading').textContent=name;get('sub').textContent=info.title;if(new URLSearchParams(location.search).get('view')==='responses'){const box=text('section','');box.id='responses';root.replaceChildren(box);get('heading').textContent=type==='register'?'ردود التسجيل':'ردود التقييم';await responses()}else draw()}catch(e){get('notice').textContent=e.message}
