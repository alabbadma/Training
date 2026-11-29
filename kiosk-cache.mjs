const dateParts=new Intl.DateTimeFormat('en',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'});
const timeParts=new Intl.DateTimeFormat('en',{timeZone:'Asia/Riyadh',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function parts(format,date){return Object.fromEntries(format.formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]))}
function riyadhNow(date=new Date()){
 const d=parts(dateParts,date),t=parts(timeParts,date);
 return {day:`${d.year}-${d.month}-${d.day}`,time:`${t.hour}:${t.minute}:${t.second}`,short:`${t.hour}:${t.minute}`}
}
function between(value,start,end){return !!start&&!!end&&value>=start&&value<=end}

export async function qrHash(value){
 const bytes=new TextEncoder().encode(String(value));
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')
}

export class FastKioskCache{
 constructor(eventKey){this.eventKey=eventKey;this.event=null;this.rows=new Map();this.raw=null}
 get ready(){return !!this.event}
 load(payload){
  if(!payload?.event||!Array.isArray(payload.participants))return false;
  this.raw=payload;this.event=payload.event;this.rows=new Map(payload.participants.map(row=>[row.key,row]));return true
 }
 schedule(day){const override=this.event?.day_times?.[day]||{};return {
  opens:override.opens||this.event.opens,punctual:override.punctual||this.event.punctual,closes:override.closes||this.event.closes,
  exit_start:override.exit_start||this.event.exit_start,exit_end:override.exit_end||this.event.exit_end
 }}
 async find(code){return this.rows.get(await qrHash(code))}
 validCode(code){return new RegExp('^'+this.eventKey.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[0-9]{10}$').test(code)}
 async decide(code,date=new Date()){
  if(!this.ready)return null;
  const now=riyadhNow(date);
  if(!this.validCode(code))return {kind:'red',message:'البطاقة لا تخص هذه الورشة',name:'',time:''};
  const row=await this.find(code);if(!row)return {kind:'red',message:'غير مسجل في الورشة',name:'',time:''};
  const schedule=this.schedule(now.day),answer={name:row.name,time:now.short,row};
  if(now.day<this.event.first_day||now.day>this.event.last_day)return {...answer,kind:'red',message:'خارج أيام الورشة'};
  if(!row.arrival_time&&row.departure_time)return {...answer,kind:'orange',message:'يوجد انصراف مسجل. راجع المشرف لتعديل الحضور',time:row.departure_time};
  if(!row.arrival_time){
   if(!between(now.time,schedule.opens,schedule.closes))return {...answer,kind:'red',message:'خارج وقت الحضور',time:''};
   row.arrival_time=now.short;
   return {...answer,kind:now.time>schedule.punctual?'orange':'green',message:now.time>schedule.punctual?'تم تسجيل الحضور المتأخر':'تم تسجيل الحضور'}
  }
  if(!this.event.checkout||(now.time<=schedule.closes&&(!schedule.exit_start||now.time<schedule.exit_start)))return {...answer,kind:'orange',message:'تم التحضير مسبقًا',time:row.arrival_time};
  if(row.departure_time)return {...answer,kind:'orange',message:'تم تسجيل الانصراف مسبقًا',time:row.departure_time};
  if(between(now.time,schedule.exit_start,schedule.exit_end)){row.departure_time=now.short;return {...answer,kind:'green',message:'تم تسجيل الانصراف'};}
  if(schedule.exit_start&&now.time<schedule.exit_start&&this.event.early)return {...answer,confirm:true};
  return {...answer,kind:'red',message:'خارج وقت الانصراف',time:''}
 }
 async applyServer(code,result){
  if(!this.ready||!result)return;const row=await this.find(code);if(!row)return;
  if(['تم تسجيل الحضور','تم تسجيل الحضور المتأخر','تم التحضير مسبقًا'].includes(result.message)&&result.time)row.arrival_time=result.time;
  if(['تم تسجيل الانصراف','تم تسجيل خروج مبكر','تم تسجيل الانصراف مسبقًا'].includes(result.message)&&result.time)row.departure_time=result.time;
 }
}

export function sameResult(a,b){return !!a&&!!b&&a.kind===b.kind&&a.message===b.message&&String(a.name||'')===String(b.name||'')&&String(a.time||'')===String(b.time||'')}
