import {walk,visible,validate,digits} from './form-core.mjs';
import {get,event,type,text,action,edge,params} from './forms-ui.mjs';
const root=get('app'),a={},preview=params.has('preview');let s,info,p=0,verified='',busy=false,uploads=0,visitor;
function fail(e){get('notice').textContent=e.message}
function draw(){
 const path=walk(s,a),fields=path.onPage[p].map(id=>s.fields.find(q=>q.id===id));if(p===path.pages.at(-1))fields.push(...s.fields.filter(q=>q.bind&&!path.shown.includes(q.id)));root.replaceChildren();const box=text('section','');root.append(box);if(s.pages.length>1)box.append(text('h2',s.pages[p]));
 const redraw=()=>{get('notice').textContent='';draw()};
 for(const q of fields){const group=document.createElement('fieldset');group.append(text('legend',(s.fields.indexOf(q)+1)+'. '+q.label+(q.required?' *':'')));if(q.hint)group.append(text('small',q.hint));box.append(group);const v=a[q.id];
 if(['text','number','email','long'].includes(q.kind)){const inp=document.createElement(q.kind==='long'?'textarea':'input');inp.value=v??'';inp.placeholder=q.hint||'';if(q.kind==='number')inp.inputMode='numeric';if(q.kind==='email')inp.type='email';inp.setAttribute('aria-label',q.label);const numeric=q.kind==='number'||q.bind==='nid'||(/جوال|هاتف/.test(q.label)&&q.kind==='text');
 const limit=Number(q.length)||(q.bind==='nid'||(/جوال|هاتف/.test(q.label)&&numeric)?10:0);
 if(numeric){inp.inputMode='numeric';if(limit>0)inp.maxLength=limit}
 const error=text('small','');error.className='field-error';error.setAttribute('role','status');error.id='error-'+q.id;inp.setAttribute('aria-describedby',error.id);
 const fieldError=()=>{
   if(!numeric&&q.kind!=='email')return false;
   const value=inp.value.trim();let message='';
   if(!value&&q.required)message='هذا الحقل مطلوب';
   else if(value&&numeric&&limit&&value.length!==limit)message='أدخل '+limit+' أرقام في حقل '+q.label;
   else if(value&&q.kind==='email'&&(!inp.validity.valid||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)))message='تأكد من البريد الإلكتروني مثل name@example.com';
   error.textContent=message;inp.setAttribute('aria-invalid',String(!!message));return !!message
 };
 inp.oninput=()=>{if(numeric){const n=digits(inp.value).replace(/[^0-9]/g,'');inp.value=limit?n.slice(0,limit):n}a[q.id]=inp.value;if(error.textContent)fieldError()};
 inp.onblur=fieldError;
 if(q.after||q.routes?.length)inp.onchange=()=>{if(!fieldError())redraw()};group.append(inp,error)}
 else if(q.kind==='select'){const sel=document.createElement('select');sel.add(new Option('اختر',''));q.options.forEach(x=>sel.add(new Option(x,x)));sel.value=v||'';sel.onchange=()=>{a[q.id]=sel.value;redraw()};group.append(sel);const pair=q.pairs?.find(x=>x[0]===v);if(pair){const display=text('p','');display.append(text('strong',(q.pairLabel||'القيمة المرتبطة')+' · '),text('bdi',pair[1]));group.append(display)}}
 else if(['radio','multi'].includes(q.kind)){for(const x of q.options){const l=text('label',''),i=document.createElement('input');i.type=q.kind==='multi'?'checkbox':'radio';i.name=q.id;i.checked=q.kind==='multi'?(v||[]).includes(x):v===x;i.onchange=()=>{if(q.kind==='multi'){a[q.id]=(a[q.id]||[]).filter(y=>y!==x);if(i.checked)a[q.id].push(x)}else a[q.id]=x;redraw()};l.append(i,' '+x);group.append(l)}}
 else if(q.kind==='file'){const inp=document.createElement('input');inp.type='file';inp.multiple=q.maxFiles>1;inp.accept=q.ext.map(x=>'.'+x).join(',');group.append(text('small',q.ext.join(' / ')+' · '+q.mb+' MB للملف · '+q.maxFiles+' ملفات'),inp,text('small',(v||[]).map(x=>x.name).join('، ')));inp.onchange=async()=>{uploads++;try{const files=Array.from(inp.files);if(files.length>q.maxFiles||files.some(f=>f.size>q.mb*1048576||!q.ext.includes(f.name.split('.').pop().toLowerCase())))throw Error('تحقق من عدد المرفقات ونوعها وحجمها');a[q.id]=await Promise.all(files.map(async f=>({name:f.name,size:f.size,data:await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(f)})})));draw()}catch(e){delete a[q.id];inp.value='';fail(e)}finally{uploads--}}}
 else{const icons={stars:'★',heart:'♥',thumb:'👍'};const choices=text('div','');choices.className='ratings';group.append(choices);for(let i=1;i<=q.scale;i++){const b=action(choices,icons[q.kind],()=>{a[q.id]=String(i);draw()});b.setAttribute('aria-label',i+' من '+q.scale);b.setAttribute('aria-pressed',String(+v===i));b.className=i<=+v?'rated':''}}
 }
 const pos=path.pages.indexOf(p);if(pos>0)action(box,'السابق',()=>{p=path.pages[pos-1];redraw()});
 action(box,pos===path.pages.length-1?'إرسال':'التالي',async()=>{if(busy)return;if(uploads)throw Error('انتظر اكتمال قراءة المرفقات');for(const q of fields)validate(q,a[q.id]);const next=walk(s,a).pages[pos+1];if(next!==undefined){p=next;redraw();return}const clean=walk(s,a,true).out;
 if(preview){get('notice').textContent='المعاينة مكتملة';return}busy=true;get('notice').textContent='جارٍ حفظ التسجيل…';try{const res=await edge({event,type,rev:info.rev,answers:clean},visitor);root.replaceChildren(text('section',res.message));get('notice').textContent='';}finally{busy=false}});
 if(preview){const l=text('a','العودة إلى التصميم');l.href='builder.html?event='+event+'&type='+type+'&resume=1';root.append(l)}
}
function otp(){root.replaceChildren();const box=text('section','');root.append(box);box.append(text('h2','التحقق من بريد @'+s.domain));const email=document.createElement('input');email.type='email';email.placeholder='البريد الإلكتروني';box.append(email);
action(box,'إرسال رمز التحقق',async()=>{const address=email.value.trim().toLowerCase();if(!address.endsWith('@'+s.domain))throw Error('أدخل بريد النطاق المطلوب');const {error}=await visitor.auth.signInWithOtp({email:address});if(error)throw error;get('notice').textContent='أدخل الرمز الوارد إلى بريدك'});const pin=document.createElement('input');pin.inputMode='numeric';pin.placeholder='رمز التحقق';box.append(pin);action(box,'تحقق ومتابعة',async()=>{const {data,error}=await visitor.auth.verifyOtp({email:email.value.trim().toLowerCase(),token:digits(pin.value.trim()),type:'email'});if(error)throw error;verified=data.user.email;const q=s.fields.find(x=>x.bind==='email');if(q)a[q.id]=verified;get('notice').textContent='';draw()})}
try{if(preview){const cached=JSON.parse(sessionStorage.getItem('wp-preview'));if(cached.event!==event||cached.type!==type)throw Error('المعاينة غير متاحة');({s,info}=cached)}else{info=await rpc('wp_form',{ev:event,typ:type});if(!info?.active||!info.open)throw Error('استقبال الردود مغلق حاليًا');s=info.spec;visitor=supabase.createClient(WORKSHOPS.url,WORKSHOPS.publishableKey,{auth:{persistSession:false,storageKey:'wp-form-visitor',detectSessionInUrl:false}})}
 document.body.dataset.look=s.look||'classic';document.body.dataset.shape=s.shape||'soft';document.body.dataset.width=s.width||'medium';
 get('heading').textContent=document.title=info.title;get('sub').textContent=type==='register'?'التسجيل في الورشة':'تقييم البرنامج';document.documentElement.style.setProperty('--brand',info.theme);document.querySelector('header').style.borderColor=info.accent;
 if(s.domain&&!preview)otp();else draw()}catch(e){fail(e)}
