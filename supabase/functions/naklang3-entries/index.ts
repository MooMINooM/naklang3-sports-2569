import {createHandler} from './handler.js';
const importId='48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9';
async function rpc(name:string,body:unknown){
 const secret=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 const response=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/'+name,{method:'POST',headers:{'Content-Type':'application/json',apikey:secret},body:JSON.stringify(body)});
 if(!response.ok){console.error('Registration database error',name,response.status);throw Error('ติดต่อฐานข้อมูลลงทะเบียนไม่ได้ กรุณาลองอีกครั้ง');}return response.json();
}
Deno.serve(createHandler({snapshot:()=>rpc('sports_naklang3_snapshot',{p_import_id:importId}),read:()=>rpc('sports_naklang3_entries_read',{p_import_id:importId}),commit:(version:number,document:unknown)=>rpc('sports_naklang3_entries_commit',{p_import_id:importId,p_version:version,p_document:document})}));
