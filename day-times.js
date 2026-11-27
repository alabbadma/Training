const dayTimes=(()=>{
 const form=document.getElementById('create'), base=form.elements, section=document.getElementById('dayTimes');
 const picker=document.getElementById('scheduleDate'), panel=document.getElementById('scheduleFields');
 const names={opens:'فتح الحضور',punctual:'نهاية الحضور في الموعد',closes:'إغلاق الحضور المتأخر',exit_start:'بداية الانصراف',exit_end:'نهاية الانصراف'};
 let overrides={};
 function render(){
   const first=base.first.value,last=base.last.value;section.hidden=!first||!last||last<=first;
   if(section.hidden)return;
   const tomorrow=new Date(first+'T00:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
   picker.min=tomorrow.toISOString().slice(0,10);picker.max=last;
   if(!picker.value||picker.value<picker.min||picker.value>last)picker.value=picker.min;
   const date=picker.value,day=1+Math.round((Date.parse(date)-Date.parse(first))/86400000);
   panel.replaceChildren();const heading=document.createElement('p');heading.textContent='اليوم '+day+' · '+date;panel.append(heading);
   for(const [key,title] of Object.entries(names)){
     if(key.startsWith('exit')&&!base.checkout.checked)continue;
     const label=document.createElement('label'),use=document.createElement('input'),time=document.createElement('input');
     use.type='checkbox';use.checked=Object.hasOwn(overrides[date]||{},key);label.append(use,' تخصيص '+title);
     time.type='time';time.setAttribute('aria-label',title);time.disabled=!use.checked;time.value=(overrides[date]?.[key]??base[key].value).slice(0,5);
     use.onchange=()=>{if(use.checked)(overrides[date]??={})[key]=base[key].value;else delete overrides[date][key];render()};
     time.oninput=()=>overrides[date][key]=time.value;panel.append(label,time)
   }
 }
 picker.onchange=render;
 form.addEventListener('change',e=>{if(['first','last','checkout',...Object.keys(names)].includes(e.target.name))render()});
 function values(){
  const result={};
  for(const [date,custom] of Object.entries(overrides)){
    if(date<=base.first.value||date>base.last.value)continue;
    const row=Object.fromEntries(Object.entries(custom).filter(([k])=>k in names&&(base.checkout.checked||!k.startsWith('exit'))));
    if(!Object.keys(row).length)continue;
    const keys=['opens','punctual','closes',...(base.checkout.checked?['exit_start','exit_end']:[])];
    const times=keys.map(k=>(row[k]??base[k].value).slice(0,5));
    if(times.some((v,i)=>!v||(i>0&&v<times[i-1])))throw Error('راجع ترتيب أوقات يوم '+date);
    result[date]=row
  }
  return result
 }
 render();return{render,values,load(saved){overrides=structuredClone(saved||{})}}
})();
