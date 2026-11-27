import {kinds} from './form-core.mjs';
export async function readSheet(file){
 if(!window.XLSX)throw Error('تعذّر تحميل قارئ Excel. حدّث الصفحة وتحقق من الاتصال.');
 const book=XLSX.read(await file.arrayBuffer());
 const rows=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1,raw:false,defval:''});
 const headers=(rows.shift()||[]).map(v=>String(v).trim());
 if(!headers.length||!rows.length)throw Error('الورقة الأولى فارغة');
 return {headers,rows:rows.filter(r=>r.some(v=>String(v).trim()))};
}
export function optionList(rows,nameCol,valueCol){
 const values=new Map();
 for(const [i,row] of rows.entries()){
  const name=String(row[nameCol]??'').trim(),value=valueCol<0?'':String(row[valueCol]??'').trim();
  if(!name||(valueCol>=0&&!value))throw Error('بيانات ناقصة في الصف '+(i+2));
  if(values.has(name)&&values.get(name)!==value)throw Error('الاسم «'+name+'» مرتبط بقيمتين. ميّز الاسمين في ملف Excel.');
  values.set(name,value);
 }
 return {options:[...values.keys()],pairs:valueCol<0?[]:[...values]};
}
export function questionList(sheet,page){
 const index=name=>sheet.headers.indexOf(name);
 for(const h of ['السؤال','نوع الإجابة'])if(index(h)<0)throw Error('عمود مفقود: '+h);
 return sheet.rows.map((row,i)=>{
  const cell=h=>String(row[index(h)]??'').trim(),label=cell('السؤال'),type=cell('نوع الإجابة');
  const kind=Object.keys(kinds).find(k=>type===k||type===kinds[k]);
  if(!label||!kind)throw Error('راجع السؤال ونوعه في الصف '+(i+2));
  const flag=cell('إجباري');if(flag&&!['نعم','لا'].includes(flag))throw Error('اكتب نعم أو لا في الصف '+(i+2));
  const q={id:'q'+crypto.randomUUID(),page,label,kind,required:flag==='نعم',hint:cell('التلميح')};
  if(['select','radio','multi'].includes(kind)){q.options=[...new Set(cell('الخيارات').split('|').map(x=>x.trim()).filter(Boolean))];if(!q.options.length)throw Error('خيارات مفقودة في الصف '+(i+2))}
  if(kind==='number'){q.length=Number(cell('عدد الخانات'));if(!Number.isInteger(q.length)||q.length<0)throw Error('عدد خانات غير صالح')}
  if(['stars','thumb','heart'].includes(kind)){q.scale=Number(cell('درجات التقييم')||5);if(!Number.isInteger(q.scale)||q.scale<2||q.scale>5)throw Error('درجات التقييم من 2 إلى 5')}
  if(kind==='file')Object.assign(q,{ext:['pdf','png','jpg','jpeg'],mb:2,maxFiles:1});
  return q;
 });
}
export function importBox(parent,title,run){
 const box=document.createElement('details'),sum=document.createElement('summary');sum.textContent=title;box.append(sum);parent.append(box);
 const inp=document.createElement('input');inp.type='file';inp.accept='.xlsx,.xls,.csv';box.append(inp);
 const panel=document.createElement('div');box.append(panel);
 inp.onchange=async()=>{panel.replaceChildren();if(!inp.files[0])return;try{await run(await readSheet(inp.files[0]),panel)}catch(e){panel.textContent=e.message}};
}
