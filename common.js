const configured=!!(WORKSHOPS.url && WORKSHOPS.publishableKey);
const db=configured && window.supabase ? supabase.createClient(WORKSHOPS.url,WORKSHOPS.publishableKey):null;
async function rpc(name,args={}){
 if(!db)throw Error('أكمل إعداد الاتصال في config.js وتحقق من الإنترنت.');
 const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message);return data;
}
