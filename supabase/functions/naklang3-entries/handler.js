import {athleticsAwards, athleticsView, saveAthleticsResult} from './athletics.js';
import {rosterLimit,rosterKey,schoolRosterKey,normalizeRosterLocks,assertUnlocked,validateQuotas,validateRelaySubmission,validateTemplate,publishedTemplate,awardText} from './policy.js';
import {jointTeamFor} from '../naklang3-sports/team-numbering.js';
import {defaults,initialize,schools,eventKey,athleticsEvents,eligible,validateRegistration,clean,placement,nameKey} from './domain.js';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,apikey,authorization','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store','Content-Type':'application/json'};
export async function hash(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(b=>b.toString(16).padStart(2,'0')).join('');}
const equal=(a,b)=>{let d=a.length^b.length;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
const token=()=>[...crypto.getRandomValues(new Uint8Array(24))].map(b=>b.toString(16).padStart(2,'0')).join('');
export function ensureCertificateNumbers(doc){
 doc.certificateNumbers??={};
 let next=Math.max(Number(doc.nextCertificateNumber)||1,...doc.certificates.map(c=>Number(/^NK3\/2569\/(\d+)$/.exec(c.serial||'')?.[1]||0)+1),...Object.values(doc.certificateNumbers).map(s=>Number(s.split('/').at(-1))+1));
 for(const c of doc.certificates)if(c.registrationId&&/^NK3\/2569\/\d+$/.test(c.serial||''))doc.certificateNumbers[c.registrationId]??=c.serial;
 for(const r of doc.registrations)if(!doc.certificateNumbers[r.id])doc.certificateNumbers[r.id]='NK3/2569/'+String(next++).padStart(5,'0');
 doc.nextCertificateNumber=next;
}
export function createHandler(store){return async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return Response.json({error:'ใช้ POST เท่านั้น'},{status:405,headers:cors});
 try{
  const text=await req.text();
  if(text.length>2500000)throw Error('ข้อมูลมากเกินไป');
  const input=JSON.parse(text);
  if(text.length>1600000&&input.action!=='template')throw Error('ข้อมูลมากเกินไป');
  const [competition,state]=await Promise.all([store.snapshot(),store.read()]);
  const snapshot={...competition,events:[...competition.events,...athleticsEvents.filter(event =>
    !competition.events.some(existing => existing.id === event.id))]};
  const doc=initialize(state.document);
  doc.templates??={};normalizeRosterLocks(doc,snapshot);doc.eventReleases??={};doc.audit??=[];ensureCertificateNumbers(doc);
  const revision=eventId=>{const event=snapshot.events.find(e=>e.id===eventId),key=event&&eventKey(event);return JSON.stringify({teams:snapshot.config.teamNumbers,draw:snapshot.config.groupDraw?.assignments?.[key],tieOrder:snapshot.config.roster?.[key],joint:snapshot.config.jointTeams?.[key],matches:snapshot.matches.filter(m=>m.eventId===eventId||event&&eventKey(m)===key).map(m=>({id:m.id,home:m.home,away:m.away,homeScore:m.homeScore,awayScore:m.awayScore,scoreSets:m.scoreSets,tieWinner:m.tieWinner})).sort((a,b)=>a.id.localeCompare(b.id))});};
  const stale=async c=>Boolean(c.resultHash&&c.resultHash!==await hash(revision(c.eventId)));
  const eventInfo=e=>({...e,key:eventKey(e),limit:rosterLimit(e),schoolNumbers:schools(snapshot.config).filter(s=>eligible(snapshot,s.number,e)).map(s=>s.number)});
  const standardCertificate=c=>c.event?.sport!=='athletics'&&!String(c.eventId).startsWith('ATH-');
  let awards;
  const participation=async(r,withTemplate=false)=>{
   const event=snapshot.events.find(e=>e.id===r.eventId);
   if(!event||!eligible(snapshot,r.schoolNumber,event)||snapshot.config.teamNumbers[r.schoolNumber]!==r.schoolName)throw Error('รายการหรือโรงเรียนเปลี่ยน กรุณาตรวจรายชื่อใหม่');
   const track=event.sport==='athletics';
   const winner=track && (awards??=athleticsAwards(snapshot,doc)).get(r.id);
   if(track&&r.status!=='approved')throw Error('กรุณายืนยันรายชื่อนักกีฬาก่อนออกเกียรติบัตร');
   const name=r.prefix+r.first+' '+r.last,checksum=(await hash(JSON.stringify([r.id,name,r.schoolName,r.eventId,...(track?[winner?.place??'participation']:[])]))).slice(0,16);
   const settings={...doc.settings,template:undefined,issueDate:doc.settings.issueDate||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())};
   return {id:'participation:'+r.id,registrationId:r.id,eventId:r.eventId,schoolNumber:r.schoolNumber,schoolName:r.schoolName,name,event:track?event:{sport:r.sport,level:r.level,type:r.type},kind:winner?'award':'participation',place:winner?.place??null,award:awardText(winner?.place),virtual:true,serial:doc.certificateNumbers[r.id],code:'NK3-P-'+r.id+'-'+checksum,issuedAt:winner?.issuedAt??r.createdAt,settings,...(withTemplate?{template:publishedTemplate(doc.settings.template)}:{}),revokedAt:null};
  };
  if(input.action==='bootstrap')return Response.json({value:{schools:schools(snapshot.config),events:snapshot.events.map(eventInfo),middleSchoolNumbers:snapshot.config.middleSchoolNumbers||[],registrationOpen:doc.settings.registrationOpen}},{headers:cors});
  if(input.action==='verify'){
   const code=clean(input.code,80,true);let c=doc.certificates.find(c=>standardCertificate(c)&&c.code===code);
   if(!c){const id=/^NK3-P-(.+)-[a-f0-9]{16}$/.exec(code)?.[1],r=doc.registrations.find(r=>r.id===id);if(r){try{const candidate=await participation(r);if(candidate.code===code)c=candidate;}catch{}}}
   return Response.json({value:c?{valid:!c.revokedAt&&!await stale(c),serial:c.serial,name:c.name,schoolName:c.schoolName,event:c.event,kind:c.kind,place:c.place,award:c.award||awardText(c.place),issuedAt:c.issuedAt,revokedAt:c.revokedAt||null}:null},{headers:cors});
  }
  if(input.action==='athletics'&&!input.key) {
   return Response.json({value:{events:athleticsView(snapshot.events,doc,snapshot)}},{headers:cors});
  }
  const key=typeof input.key==='string'&&input.key.length<=256?input.key:'';
  if(!key)throw Error('กรอกรหัสเข้าใช้งาน');const digest=await hash(key);
  const admin=equal(digest,snapshot.admin_key_hash);
  const access=!admin&&Object.values(doc.access).find(a=>equal(a.hash,digest));
  if(!admin&&(!access||snapshot.config.teamNumbers[access.number]!==access.name))return Response.json({error:'รหัสไม่ถูกต้องหรือถูกเปลี่ยนแล้ว'},{status:401,headers:cors});
  if(['athletics','saveAthleticsResult'].includes(input.action)){
   if(!admin)return Response.json({error:'เฉพาะผู้จัดการแข่งขัน'},{status:403,headers:cors});
   if(input.action==='saveAthleticsResult'){
    if(input.expectedVersion!==state.version)throw Error('ข้อมูลเปลี่ยนแล้ว กรุณาโหลดข้อมูลใหม่ก่อนบันทึก');
    saveAthleticsResult(snapshot.events.find(e=>e.id===input.eventId),input,doc,snapshot);
    if(!await store.commit(state.version,doc))throw Error('มีการบันทึกพร้อมกัน กรุณาโหลดข้อมูลใหม่');
    state.version++;
   }
   return Response.json({value:{role:'admin',version:state.version,events:athleticsView(snapshot.events,doc,snapshot,true)}},{headers:cors});
  }
  const owner=admin?'':access.name;
  const canSee=r=>admin||r.schoolName===owner;
  const jointFor=(event,number)=>{
   const joint=jointTeamFor(snapshot.config.teamNumbers,event,snapshot.config.jointTeams);
   return joint?.members.includes(number)?joint:null;
  };
  const jointEvents=Object.fromEntries(snapshot.events.map(event=>[eventKey(event),jointTeamFor(snapshot.config.teamNumbers,eventKey(event),snapshot.config.jointTeams)]).filter(([,joint])=>joint&&(admin||joint.members.includes(access.number))));
  const canReadRegistration=r=>canSee(r)||Boolean(jointFor(r.eventKey,r.schoolNumber)?.members.includes(access?.number));
  const response=async()=>{
   const certificates=doc.certificates.filter(c=>standardCertificate(c)&&canSee(c));
   for(const r of doc.registrations.filter(canSee)){if(certificates.some(c=>c.registrationId===r.id&&!c.revokedAt))continue;try{certificates.push(await participation(r));}catch{}}
   return ({role:admin?'admin':'school',schoolNumber:admin?'':access.number,schoolName:owner,version:state.version,settings:admin?doc.settings:{...doc.settings,template:undefined},eligibleEventIds:admin?snapshot.events.map(e=>e.id):snapshot.events.filter(e=>eligible(snapshot,access.number,e)).map(e=>e.id),rosterLocks:Object.fromEntries(Object.entries(doc.rosterLocks).filter(([,l])=>admin||l.schools.includes(access.number))),eventReleases:doc.eventReleases,schools:schools(snapshot.config),events:snapshot.events.map(eventInfo),middleSchoolNumbers:snapshot.config.middleSchoolNumbers||[],athletes:(doc.athletes||[]).filter(canSee),jointEvents,registrations:doc.registrations.filter(canReadRegistration),certificates:certificates.map(({code,...c})=>({...c,code})),...(admin?{access:schools(snapshot.config).map(s=>({...s,active:Boolean(doc.access[s.number]),updatedAt:doc.access[s.number]?.updatedAt})),simulationActive:Boolean(snapshot.config.scoreSimulation?.active)}:{})});};
  if(input.action==='read')return Response.json({value:await response()},{headers:cors});
  if(input.action==='certificate'){
   if(typeof input.id==='string'&&input.id.startsWith('participation:')){const r=doc.registrations.find(r=>r.id===input.id.slice(14)&&canSee(r));if(!r)throw Error('ไม่พบรายชื่อในโรงเรียนของคุณ');const final=doc.certificates.find(c=>standardCertificate(c)&&c.registrationId===r.id&&!c.revokedAt&&!c.virtual);if(final&&!await stale(final))return Response.json({value:{...final,template:publishedTemplate(doc.templates[final.templateId]||final.template)}},{headers:cors});return Response.json({value:await participation(r,true)},{headers:cors});}
   const c=doc.certificates.find(c=>standardCertificate(c)&&c.id===input.id&&canSee(c));if(!c||c.revokedAt)throw Error('ไม่พบเกียรติบัตรที่ใช้งานได้');if(await stale(c))throw Error('ผลการแข่งขันเปลี่ยนแล้ว ต้องให้ผู้จัดยืนยันและออกเกียรติบัตรใหม่');return Response.json({value:{...c,template:publishedTemplate(doc.templates[c.templateId]||c.template)}},{headers:cors});
  }
  if(input.expectedVersion!==state.version)throw Error('ข้อมูลเปลี่ยนแล้ว กรุณาโหลดข้อมูลใหม่ก่อนบันทึก');
  let extra={};const now=new Date().toISOString();
  if(input.action==='access'){
   if(!admin)throw Error('เฉพาะผู้จัดการแข่งขัน');const number=String(input.schoolNumber),name=snapshot.config.teamNumbers?.[number];if(!name)throw Error('ยังไม่ได้กำหนดโรงเรียนในหมายเลขนี้');const code=token();doc.access[number]={number,name,hash:await hash(code),updatedAt:now};extra={accessCode:code,schoolName:name};
  }else if(input.action==='settings'){
   if(!admin)throw Error('เฉพาะผู้จัดการแข่งขัน');const s=input.settings||{};
   if(typeof s.registrationOpen!=='boolean')throw Error('สถานะรับสมัครไม่ถูกต้อง');
   doc.settings={...doc.settings,registrationOpen:s.registrationOpen,tournament:clean(s.tournament,180,true),issuer:clean(s.issuer,150,true),issueDate:clean(s.issueDate,10),signer:clean(s.signer,100),position:clean(s.position,120)};
   if(doc.settings.issueDate){const date=new Date(doc.settings.issueDate+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(doc.settings.issueDate)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==doc.settings.issueDate)throw Error('วันที่ไม่ถูกต้อง');}

  }else if(input.action==='saveAthlete'){
   if(!admin&&!doc.settings.registrationOpen)throw Error('ปิดรับสมัครแล้ว');
   const schoolNumber=admin?String(input.schoolNumber):access.number;
   const schoolName=snapshot.config.teamNumbers[schoolNumber];
   if(!schoolName)throw Error('กรุณาเลือกโรงเรียน');
   const prefix=clean(input.prefix,20,true),first=clean(input.first,60,true),last=clean(input.last,80,true);
   const grade=clean(input.grade,8,true),shirt=clean(input.shirt,3);
   if(!['เด็กชาย','เด็กหญิง','นาย','นางสาว'].includes(prefix)||! /^(อ\.[1-3]|ป\.[1-6]|ม\.[1-3])$/.test(grade)||shirt&&!/^\d{1,3}$/.test(shirt))throw Error('ตรวจคำนำหน้า ระดับชั้น และเลขเสื้อ');
   doc.athletes??=[];
   const athlete=doc.athletes.find(a=>a.id===input.id&&canSee(a));
   if(athlete)assertUnlocked(doc,snapshot,doc.registrations.filter(r=>r.athleteId===athlete.id));
   if(input.id&&(!athlete||athlete.schoolName!==schoolName))throw Error('ไม่พบทะเบียนนักกีฬา');
   if(doc.athletes.some(a=>a.id!==input.id&&a.schoolName===schoolName&&a.nameKey===nameKey(first,last)))throw Error('มีนักกีฬาชื่อนี้ในทะเบียนโรงเรียนแล้ว');
   const record={id:athlete?.id||crypto.randomUUID(),schoolName,schoolNumber,prefix,first,last,grade,shirt,nameKey:nameKey(first,last)};
   if(athlete)doc.athletes[doc.athletes.indexOf(athlete)]=record;
   else doc.athletes.push(record);
  }else if(input.action==='saveApplication'){
   if(!admin&&!doc.settings.registrationOpen)throw Error('ปิดรับสมัครแล้ว');
   let ids=input.athleteIds;
   const schoolNumber=admin?String(input.schoolNumber):access.number;
   const schoolName=snapshot.config.teamNumbers[schoolNumber],eventId=input.eventId;
   if(!schoolName)throw Error('กรุณาเลือกโรงเรียน');
   const event=snapshot.events.find(e=>e.id===eventId);
   const joint=event&&jointFor(eventKey(event),schoolNumber);
   if(input.csvRows===undefined&&joint&&doc.registrations.some(r=>r.eventId===eventId&&r.schoolName===schoolName&&(!input.id||r.applicationId!==input.id)))throw Error('โรงเรียนมีรายชื่อในทีมร่วมแล้ว กรุณาแก้ไขใบสมัครเดิม');
   if(input.csvRows!==undefined){
    if(!Array.isArray(input.csvRows)||!input.csvRows.length||input.csvRows.length>60)throw Error('นำเข้าใบสมัครใหม่ได้ครั้งละ 1–60 คน');
    doc.athletes??=[];
    ids=input.csvRows.map((raw,index)=>{
     try{
      const row=validateRegistration({...raw,eventId},snapshot,schoolNumber);
      const existing=doc.athletes.find(a=>a.schoolName===schoolName&&a.nameKey===row.nameKey);
      if(existing){
       for(const field of ['prefix','grade','shirt'])existing[field]=row[field];
       return existing.id;
      }
      const {prefix,first,last,grade,shirt,nameKey}=row;
      const athlete={id:crypto.randomUUID(),schoolNumber,schoolName,prefix,first,last,grade,shirt,nameKey};
      doc.athletes.push(athlete);
      return athlete.id;
     }catch(error){throw Error('แถวข้อมูล '+(index+2)+': '+error.message);}
    });
   }
   if(!Array.isArray(ids)||!ids.length||ids.length>60||new Set(ids).size!==ids.length)throw Error('เลือกนักกีฬา 1–60 คนโดยไม่ซ้ำ');
   const old=doc.registrations.filter(r=>r.schoolName===schoolName&&r.eventId===eventId&&(input.csvRows!==undefined||input.id&&r.applicationId===input.id));
   assertUnlocked(doc,snapshot,[{...event,eventId,schoolNumber},...old]);
   if(input.id&&(!old.length||old.some(r=>!canSee(r)||r.schoolName!==schoolName||r.eventId!==eventId||!['draft','submitted','rejected'].includes(r.status))))throw Error('แก้ไขได้เฉพาะใบสมัครเดิมที่เป็นแบบร่างหรือส่งกลับแล้ว');
   if(old.some(r=>doc.certificates.some(c=>c.registrationId===r.id&&!c.revokedAt)))throw Error('ใบสมัครนี้มีเกียรติบัตรที่ยังใช้งานอยู่');
   const applicationId=old[0]?.applicationId||crypto.randomUUID(),coach=clean(input.coach,100);
   const rows=ids.map(id=>{
    const athlete=(doc.athletes||[]).find(a=>a.id===id&&a.schoolName===schoolName);
    if(!athlete)throw Error('เลือกได้เฉพาะนักกีฬาในทะเบียนโรงเรียน');
    const row=validateRegistration({...athlete,eventId,coach},snapshot,schoolNumber);
    if(doc.registrations.some(r=>!old.includes(r)&&r.applicationId!==applicationId&&r.schoolName===schoolName&&r.eventId===eventId&&r.nameKey===row.nameKey))throw Error('นักกีฬาคนนี้อยู่ในใบสมัครรายการนี้แล้ว');
    const previous=old.find(r=>r.athleteId===id||r.nameKey===row.nameKey);
    return {...row,id:previous?.id||crypto.randomUUID(),applicationId,athleteId:id,status:'draft',reviewNote:'',createdAt:previous?.createdAt||now,updatedAt:now};
   });
   doc.registrations=doc.registrations.filter(r=>!old.includes(r)&&r.applicationId!==applicationId).concat(rows);
   validateQuotas(doc,snapshot,new Set(rows.map(r=>rosterKey(snapshot,r))));
  }else if(input.action==='save'){
   if(!admin&&!doc.settings.registrationOpen)throw Error('ปิดรับสมัครแล้ว');const rows=input.rows;
   if(!Array.isArray(rows)||!rows.length||rows.length>60)throw Error('เพิ่มได้ครั้งละ 1–60 คน');
   for(const raw of rows){const previous=raw.id&&doc.registrations.find(r=>r.id===raw.id);if(raw.id&&!previous)throw Error('ไม่พบรายชื่อ');if(previous&&(previous.applicationId||!canSee(previous)||!['draft','rejected'].includes(previous.status)))throw Error('แก้ไขได้เฉพาะแบบร่างหรือรายการส่งกลับแก้ไข');
    const school=admin?String(raw.schoolNumber):access.number;
    const row=validateRegistration(raw,snapshot,school);assertUnlocked(doc,snapshot,[row]);
    if(!previous&&jointFor(row.eventKey,school))throw Error('กรุณาสร้างใบสมัครระดับทีมสำหรับรายการทีมร่วม');
    if(previous&&previous.schoolName!==row.schoolName)throw Error('ไม่สามารถย้ายรายชื่อข้ามโรงเรียน');
    if(doc.registrations.some(r=>r.id!==raw.id&&r.schoolName===row.schoolName&&r.eventId===row.eventId&&r.nameKey===row.nameKey))throw Error('มีชื่อ '+row.first+' '+row.last+' ในรายการนี้แล้ว');
    const next={...row,id:previous?.id||crypto.randomUUID(),status:'draft',reviewNote:'',createdAt:previous?.createdAt||now,updatedAt:now};
    if(previous)doc.registrations[doc.registrations.indexOf(previous)]=next;else doc.registrations.push(next);
   }
  }else if(['submit','withdraw','delete','review'].includes(input.action)){
   const ids=input.ids;if(!Array.isArray(ids)||!ids.length||ids.length>200)throw Error('เลือก 1–200 รายชื่อ');
   const selectedIds=new Set(ids);
   const selectedRows=doc.registrations.filter(r=>selectedIds.has(r.id));
   if(input.action!=='review')assertUnlocked(doc,snapshot,selectedRows);
   if(input.action==='review'&&selectedRows.some(r=>doc.rosterLocks[schoolRosterKey(snapshot,r)]))throw Error('รายชื่อยืนยันแล้ว ให้ใช้เปิดแก้ไขรายชื่อก่อน');
   if(selectedRows.length!==selectedIds.size||selectedRows.some(r=>!canReadRegistration(r)))throw Error('ไม่พบใบสมัครที่เลือก');
   const isTeamTransition=input.action!=='delete';
   if(!admin&&selectedRows.some(r=>!canSee(r)))throw Error('ดำเนินการได้เฉพาะรายชื่อของโรงเรียนตนเอง');
   const applications=new Set(selectedRows.map(r=>r.applicationId).filter(Boolean));
   if(doc.registrations.some(r=>applications.has(r.applicationId)&&!selectedIds.has(r.id)))throw Error('กรุณาดำเนินการพร้อมกันทั้งใบสมัคร');
   if(input.action==='submit'||input.action==='review'&&input.status==='approved')validateRelaySubmission(selectedRows,doc.registrations);
   for(const id of selectedIds){
    const r=doc.registrations.find(r=>r.id===id);if(!r||!(isTeamTransition?canReadRegistration(r):canSee(r)))throw Error('ไม่พบรายชื่อในโรงเรียนของคุณ');
    const issued=doc.certificates.some(c=>c.registrationId===id&&!c.revokedAt);
    if(input.action==='submit'){if(!doc.settings.registrationOpen&&!admin)throw Error('ปิดรับสมัครแล้ว');if(!['draft','submitted','rejected'].includes(r.status))throw Error('สถานะนี้ส่งตรวจไม่ได้');if(!eligible(snapshot,r.schoolNumber,snapshot.events.find(e=>e.id===r.eventId)))throw Error('สิทธิ์รายการแข่งขันเปลี่ยน กรุณาตรวจสอบ');r.status='submitted';r.reviewNote='';}
    if(input.action==='withdraw'){if(r.status!=='submitted')throw Error('ถอนส่งได้เฉพาะรายการรอตรวจ');r.status='draft';}
    if(input.action==='delete'){if(!['draft','submitted','rejected'].includes(r.status)||issued)throw Error('ลบได้เฉพาะแบบร่างที่ยังไม่ได้ออกเกียรติบัตร');doc.registrations=doc.registrations.filter(x=>x.id!==id);}
    if(input.action==='review'){if(!admin)throw Error('เฉพาะผู้จัดการแข่งขัน');if(!['approved','rejected'].includes(input.status)||!['submitted','approved'].includes(r.status)||issued)throw Error('รายการนี้ยังตรวจไม่ได้หรือมีเกียรติบัตรที่ต้องเพิกถอนก่อน');r.reviewNote=clean(input.note,300);if(input.status==='rejected'&&!r.reviewNote)throw Error('ระบุเหตุผลที่ส่งกลับแก้ไข');r.status=input.status;}
    r.updatedAt=now;
   }
  }else if(['confirmRoster','reopenRoster'].includes(input.action)){
   if(!admin)throw Error('เฉพาะผู้จัดการแข่งขัน');
   const event=snapshot.events.find(e=>e.id===input.eventId),schoolNumber=String(input.schoolNumber);
   if(!event||!eligible(snapshot,schoolNumber,event))throw Error('ไม่พบรายการหรือโรงเรียน');
   const k=schoolRosterKey(snapshot,{...event,eventId:event.id,schoolNumber});
   const rows=doc.registrations.filter(r=>schoolRosterKey(snapshot,r)===k);
   if(!rows.length)throw Error('ยังไม่มีรายชื่อ');
   if(input.action==='confirmRoster'){
    validateQuotas(doc,snapshot,new Set(rows.map(r=>rosterKey(snapshot,r))));
    validateRelaySubmission(rows,doc.registrations);
    for(const r of rows){validateRegistration(r,snapshot,r.schoolNumber);r.status='approved';r.updatedAt=now;}
    doc.rosterLocks[k]={eventId:event.id,schools:[schoolNumber],confirmedAt:now,count:rows.length};
   }else{
    const reason=clean(input.note,300,true);
    if(doc.certificates.some(c=>c.eventId===event.id&&rows.some(r=>r.id===c.registrationId)&&!c.revokedAt))throw Error('เพิกถอนเกียรติบัตรของทีมนี้ก่อนเปิดแก้ไข');
    delete doc.rosterLocks[k];for(const r of rows){r.status='draft';r.reviewNote=reason;r.updatedAt=now;}
   }
   doc.audit.push({action:input.action,eventId:event.id,schoolNumber,note:clean(input.note,300),at:now});
  }else if(input.action==='template'){
   if(!admin)throw Error('เฉพาะผู้จัดการแข่งขัน');doc.settings.template=validateTemplate(input.template);
  }else if(['releaseEvent','issue'].includes(input.action)){
   if(!admin)throw Error('เฉพาะผู้จัดการแข่งขัน');
   if(!doc.settings.issueDate||!doc.settings.signer||!doc.settings.position)throw Error('ตั้งค่าวันออกเกียรติบัตร ชื่อผู้ลงนาม และตำแหน่งก่อน');
   if(!doc.settings.template)throw Error('อัปโหลดพื้นหลังและจัดตำแหน่งเกียรติบัตรก่อน');
   let eventId=input.eventId;
   if(input.action==='issue'){
    const ids=new Set(input.ids||[]),list=doc.registrations.filter(r=>ids.has(r.id));
    if(!list.length||new Set(list.map(r=>r.eventId)).size!==1)throw Error('เลือกออกรายการเดียวต่อครั้ง');eventId=list[0].eventId;
   }
   if(snapshot.events.some(e=>e.id===eventId&&e.sport==='athletics'))throw Error('กรุณาบันทึกอันดับที่หน้ากรีฑา');
   const rows=doc.registrations.filter(r=>r.eventId===eventId);
   if(!rows.length||rows.some(r=>r.status!=='approved'||!doc.rosterLocks[schoolRosterKey(snapshot,r)]))throw Error('ยืนยันรายชื่อทุกทีมในรายการนี้ก่อน');
   const template=publishedTemplate(doc.settings.template);
   const resultHash=await hash(revision(eventId)),templateId=await hash(JSON.stringify(template));doc.templates[templateId]=template;
   const results=rows.map(r=>{if(snapshot.config.teamNumbers[r.schoolNumber]!==r.schoolName)throw Error('ชื่อโรงเรียนเปลี่ยน กรุณาตรวจรายชื่อก่อน');validateRegistration(r,snapshot,r.schoolNumber);return {r,place:placement(snapshot,r)};});
   for(const {r,place} of results){
    if(doc.certificates.some(c=>c.registrationId===r.id&&!c.revokedAt&&c.resultHash===resultHash))continue;
    for(const c of doc.certificates)if(c.registrationId===r.id&&!c.revokedAt)c.revokedAt=now;
    doc.certificates.push({id:crypto.randomUUID(),code:'NK3-'+token().slice(0,32),serial:doc.certificateNumbers[r.id],registrationId:r.id,eventId,resultHash,schoolNumber:r.schoolNumber,schoolName:r.schoolName,name:r.prefix+r.first+' '+r.last,event:{sport:r.sport,level:r.level,type:r.type},kind:place?'award':'participation',place,award:awardText(place),issuedAt:now,settings:{...doc.settings,template:undefined},templateId,revokedAt:null});
   }
   doc.eventReleases[eventId]={at:now,resultHash,count:rows.length};
   doc.audit.push({action:'releaseEvent',eventId,at:now});
  }else if(input.action==='revoke'){
   if(!admin)throw Error('เฉพาะผู้จัดการแข่งขัน');const c=doc.certificates.find(c=>c.id===input.id);if(!c)throw Error('ไม่พบเกียรติบัตร');c.revokedAt=now;
  }else throw Error('ไม่รองรับคำสั่งนี้');
  if(['save','saveApplication','submit','review'].includes(input.action))validateQuotas(doc,snapshot);
  if(doc.audit.length>2000)doc.audit=doc.audit.slice(-2000);
  if((doc.athletes||[]).length>8000||doc.registrations.length>8000||doc.certificates.length>16000)throw Error('จำนวนรายการเกินขอบเขตระบบ');
  ensureCertificateNumbers(doc);
  const saved=await store.commit(state.version,doc);if(!saved)throw Error('มีการบันทึกพร้อมกัน กรุณาโหลดข้อมูลใหม่');state.version++;
  return Response.json({value:{...await response(),...extra}},{headers:cors});
 }catch(error){return Response.json({error:error instanceof SyntaxError?'ข้อมูล JSON ไม่ถูกต้อง':error.message||'ดำเนินการไม่สำเร็จ'},{status:400,headers:cors});}
};}

