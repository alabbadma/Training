export const get=id=>document.getElementById(id);
export const params=new URLSearchParams(location.search),event=params.get('event'),type=params.get('type')==='evaluate'?'evaluate':'register';
export const text=(tag,s)=>{const n=document.createElement(tag);n.textContent=s;return n};
export function control(parent,title,value,set,choices){const label=text('label',title),input=document.createElement(choices?'select':'input');if(choices)for(const [key,name] of choices)input.add(new Option(name,key));input.value=value??'';input.onchange=()=>set(input.value);label.append(input);parent.append(label);return input}
export function check(parent,title,value,set){const l=text('label',''),i=document.createElement('input');i.type='checkbox';i.checked=!!value;i.onchange=()=>set(i.checked);l.append(i,' '+title);parent.append(l)}
export function action(parent,title,fn){const b=text('button',title);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){get('notice').textContent=e.message}finally{b.disabled=false}};parent.append(b);return b}
export async function edge(body,client=db){const session=(await client.auth.getSession()).data.session;
const res=await fetch(WORKSHOPS.url+'/functions/v1/workshop-form',{method:'POST',headers:{apikey:WORKSHOPS.publishableKey,'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify(body)});const result=await res.json();if(!res.ok)throw Error(result.error||'تعذّر الاتصال');return result}
