import {sportsConfig} from './config.js?v=20261123-supabase';
export async function entriesRequest(action,{key='',version,...payload}={}) {
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
 try{const response=await fetch(sportsConfig.apiUrl.replace(/naklang3-sports$/,'naklang3-entries'),{method:'POST',headers:{'Content-Type':'application/json',apikey:sportsConfig.publishableKey},body:JSON.stringify({action,key,expectedVersion:version,...payload}),signal:controller.signal,cache:'no-store'});const body=await response.json();if(!response.ok||body.error)throw Error(body.error||'ติดต่อระบบลงทะเบียนไม่ได้');return body.value;}
 catch(e){if(e.name==='AbortError')throw Error('ระบบตอบกลับช้า กรุณาโหลดข้อมูลใหม่ก่อนลองบันทึกอีกครั้ง');throw e;}finally{clearTimeout(timer);}
}
