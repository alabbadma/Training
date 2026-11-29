export const kinds={text:'نص قصير',long:'نص مطوّل',number:'أرقام',email:'بريد إلكتروني',radio:'اختيار واحد',multi:'اختيارات متعددة',select:'قائمة منسدلة',stars:'نجوم',thumb:'إبهام',heart:'قلوب',file:'ملف مرفق'};
export const digits=s=>String(s??'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<'۰'?1632:1776)));
export function numericMeta(q){
 const label=String(q.label||'');
 const fixedTen=q.bind==='nid'||/رقم\s*الهوية|السجل\s*المدني|جوال|هاتف/.test(label);
 const numeric=q.kind==='number'||fixedTen;
 return {numeric,fixedTen,limit:fixedTen?10:(numeric?Number(q.length)||0:0)};
}
export function defaults(type){
 const field=(id,label,kind,bind)=>({id,label,kind,bind,required:true,page:0});
 return {pages:['الصفحة الأولى'],fields:type==='register'?[field('name','الاسم الكامل','text','name'),{...field('nid','رقم الهوية','number','nid'),length:10},field('email','البريد الإلكتروني','email','email')]:[{...field('rating','كيف تقيّم الورشة؟','stars',''),scale:5}],domain:'',message:'شكرًا لك، تم استلام ردك.',mail:false,subject:'تأكيد التسجيل في {{الورشة}}',body:'أهلًا {{name}}، تم تسجيلك في {{الورشة}}. بطاقتك: {{البطاقة}}',linked:false};
}
export function visible(q,a){return !q.when||[].concat(a[q.when]??[]).includes(q.equals)}
export function pageFields(s,p,a){const clean={};const result=[];for(const q of s.fields){if(q.page>p||!visible(q,clean))continue;if(q.page===p)result.push(q);clean[q.id]=a[q.id]}return result}
export function walk(s,answers,check=false){
 const out={},pages=[],shown=[],onPage={};
 function visit(page,host,inline){
   let next=s.pageNext?.[page]||String(page+1);
   for(const q of s.fields.filter(q=>q.page===page)){
     if(!visible(q,out)||shown.includes(q.id))continue;
     shown.push(q.id);onPage[host].push(q.id);
     let v=answers[q.id];
     if(numericMeta(q).numeric)v=digits(v).replace(/[^0-9]/g,'').trim();
     if(typeof v==='string')v=v.trim();
     if(check)validate(q,v);
     if(v!==undefined)out[q.id]=v;
     if(q.kind==='select'&&q.pairs?.length&&v){const pair=q.pairs.find(x=>x[0]===v);if(pair)out[q.id+'__linked']=String(pair[1])}
     const values=Array.isArray(v)?v:[v];
     const rule=(q.routes||[]).find(r=>values.includes(r.value));
     const answered=v!=null&&v!==''&&(!Array.isArray(v)||v.length>0);
     const dest=rule?.target||(answered?q.after:null);
     if(dest && s.privatePages?.[Number(dest)] && Number(dest)>page){
       visit(Number(dest),host,true);
     }else if(dest){next=dest;break}
     if(inline && q.resumeGeneral)break;
     if(q.routeValue&&v===q.routeValue)next=q.target;
   }
   return next;
 }
 let p=0;
 while(p<s.pages.length){
   pages.push(p);onPage[p]=[];
   const next=visit(p,p,false);p=next==='end'?s.pages.length:Number(next);
   if(!(p>pages.at(-1)))throw Error('راجع مسار الصفحات');
 }
 // Identity fields still needed for the card are collected on the last visited page.
 for(const q of s.fields.filter(q=>q.bind&&!shown.includes(q.id))){
   const v=numericMeta(q).numeric?digits(answers[q.id]).replace(/[^0-9]/g,'').trim():String(answers[q.id]??'').trim();
   if(check)validate(q,v);out[q.id]=v;
 }
 return {out,pages,shown,onPage};
}
export function validate(q,v){
 const empty=v==null||v===''||(Array.isArray(v)&&!v.length);const fail=()=>{throw Error('تحقق من حقل «'+q.label+'»')};if(empty){if(q.required)fail();return}
 if(q.kind==='multi'){if(!Array.isArray(v)||v.some(x=>!q.options.includes(x)))fail();return}
 if(q.kind==='file'){if(!Array.isArray(v)||v.length>(q.maxFiles||1))fail();for(const f of v){if(typeof f.name!=='string'||typeof f.data!=='string'||!Number.isInteger(f.size)||f.size<1||f.size>q.mb*1048576||f.data.length!==4*Math.ceil(f.size/3)||!q.ext.includes(f.name.split('.').pop().toLowerCase()))fail()}return}
 if(typeof v!=='string'||v.length>6000)fail();
 const numeric=numericMeta(q);if(numeric.numeric&&(!/^\d+$/.test(v)||(numeric.limit&&v.length!==numeric.limit)))fail();
 if(q.kind==='email'&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))fail();
 if(['radio','select'].includes(q.kind)&&!q.options.includes(v))fail();
 if(['stars','heart','thumb'].includes(q.kind)&&(!/^[1-9]$/.test(v)||+v>q.scale))fail();
}
export function checkSpec(s,type){
 if(!s.pages?.length||!s.fields?.length)throw Error('أضف سؤالًا واحدًا على الأقل');
 const seen=new Set(),bindings=new Set();let prev=-1;
 for(const q of s.fields){if(!q.label.trim()||!kinds[q.kind]||seen.has(q.id)||!Number.isInteger(q.page)||q.page<prev||q.page>=s.pages.length)throw Error('راجع ترتيب الصفحات وعناوين الأسئلة');prev=q.page;
 if(q.when&&!seen.has(q.when))throw Error('سؤال الشرط يجب أن يسبق السؤال التابع');seen.add(q.id);
 if(q.bind){if(bindings.has(q.bind)||!q.required||q.when)throw Error('حقول المشارك الأساسية مطلوبة لإصدار البطاقة');bindings.add(q.bind)}
 if(['multi','radio','select'].includes(q.kind)&&!q.options?.length)throw Error('أدخل خيارات السؤال');
 const validTarget=t=>t==='end'||(Number.isInteger(Number(t))&&Number(t)>q.page&&Number(t)<s.pages.length);
 if(q.after&&!validTarget(q.after))throw Error('راجع وجهة السؤال');
 for(const rule of q.routes||[])if(!validTarget(rule.target)||!String(rule.value).trim())throw Error('راجع شرط المسار ووجهته');
 if(q.routeValue&&(!['radio','select'].includes(q.kind)||!q.options.includes(q.routeValue)||(q.target!=='end'&&!(Number(q.target)>q.page&&Number(q.target)<s.pages.length))))throw Error('اختر مسارًا صالحًا بعد السؤال');
 if(q.kind==='file'&&(!q.ext?.length||!(q.mb>0&&q.mb<=5)||!(q.maxFiles>=1&&q.maxFiles<=5)))throw Error('حدد أنواع الملفات وعددها وحجمها حتى 5 MB للملف');
 }
 if(type==='register'&&!['name','nid','email'].every(x=>bindings.has(x)))throw Error('يلزم الاسم والهوية والبريد للتسجيل');
 if(s.linked&&type==='evaluate'&&!bindings.has('nid'))throw Error('أضف حقل هوية مربوطًا بالمشارك للتقييم المرتبط');
 if(s.mail&&!bindings.has('email'))throw Error('يلزم حقل بريد لإرسال التأكيد');
}

