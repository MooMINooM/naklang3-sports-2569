import assert from 'node:assert/strict';
import {createHandler,hash} from '../supabase/functions/naklang3-entries/handler.js';
import {rosterLimit,templateFields} from '../supabase/functions/naklang3-entries/policy.js';
import {validateRegistration,placement} from '../supabase/functions/naklang3-entries/domain.js';
import {imagesPdf,awardText} from '../certificate-pdf.js';
import {parseRosterCsv} from '../roster-csv.js';
let snapshot={admin_key_hash:await hash('admin'),config:{teamNumbers:{1:'โรงเรียนหนึ่ง',2:'โรงเรียนสอง',3:'โรงเรียนสาม',4:'โรงเรียนสี่',5:'โรงเรียนห้า'},middleSchoolNumbers:['1','2','3','4'],jointTeams:{}},events:[{id:'V',sport:'volleyball',level:'upper',type:'boys'},{id:'K',sport:'football',level:'kg',type:'boys'},{id:'T',sport:'takraw',level:'upper',type:'girls'}],matches:[]},persisted={version:1,document:{}};
const handler=createHandler({snapshot:async()=>structuredClone(snapshot),read:async()=>structuredClone(persisted),commit:async(v,d)=>{if(v!==persisted.version)return false;persisted={version:v+1,document:structuredClone(d)};return true;}});
async function call(action,payload={},key='admin',version=persisted.version){const res=await handler(new Request('http://test',{method:'POST',body:JSON.stringify({action,key,expectedVersion:version,...payload})}));return {status:res.status,...await res.json()};}
async function good(action,payload,key){const res=await call(action,payload,key);assert.equal(res.status,200,res.error);return res.value;}
const code1=(await good('access',{schoolNumber:'1'})).accessCode,code2=(await good('access',{schoolNumber:'2'})).accessCode;
const row=(i,grade='ป.1')=>({prefix:'เด็กชาย',first:'นักกีฬา'+i,last:'ทดสอบ',grade,shirt:''});
assert.equal(rosterLimit({sport:'football',level:'kg'}),10);assert.equal(rosterLimit({sport:'football',level:'middle'}),15);assert.equal(rosterLimit({sport:'volleyball'}),12);assert.equal(rosterLimit({sport:'takraw'}),5);assert.equal(rosterLimit({sport:'petanque'}),5);
let data=await good('saveApplication',{eventId:'V',csvRows:[row(1),row(2)]},code1);assert.equal(data.registrations.length,2);assert.equal(data.events[0].limit,12);
assert.equal((await good('read',{},code2)).registrations.length,0);
assert.equal((await call('saveApplication',{eventId:'V',csvRows:Array.from({length:13},(_,i)=>row(i))},code1)).status,400);assert.equal(persisted.document.registrations.length,2);
await good('submit',{ids:data.registrations.map(r=>r.id)},code1);
data=await good('saveApplication',{eventId:'V',csvRows:[row(3)]},code1);assert.equal(data.registrations.length,1);assert.equal(data.registrations[0].first,'นักกีฬา3');
await good('confirmRoster',{eventId:'V',schoolNumber:'1'});
assert.equal((await call('saveApplication',{eventId:'V',csvRows:[row(4)]},code1)).status,400);
assert.equal((await call('save',{rows:[{...row(4),eventId:'V'}]},code1)).status,400);
assert.equal((await call('delete',{ids:[data.registrations[0].id]},code1)).status,400);
assert.equal((await call('reopenRoster',{eventId:'V',schoolNumber:'1',note:'แก้ไข'},code1)).status,400);
await good('reopenRoster',{eventId:'V',schoolNumber:'1',note:'ตรวจชื่อใหม่'});
await good('saveApplication',{eventId:'V',csvRows:[row(5)]},code1);await good('confirmRoster',{eventId:'V',schoolNumber:'1'});
// Limits cover individual/legacy API and all applications as well.
assert.equal((await call('save',{rows:Array.from({length:11},(_,i)=>({...row(i,'อ.3'),eventId:'K'}))},code1)).status,400);
// Shared team quota is combined, both schools can see it, submission and confirmation are independent.
await good('reopenRoster',{eventId:'V',schoolNumber:'1',note:'จัดทีมร่วม'});
snapshot.config.jointTeams['volleyball:upper:boys']={members:['1','2'],coordinator:'1',name:'โรงเรียนหนึ่งและโรงเรียนสอง'};
await good('saveApplication',{eventId:'V',csvRows:Array.from({length:8},(_,i)=>row(i))},code1);
assert.equal((await call('saveApplication',{eventId:'V',csvRows:Array.from({length:5},(_,i)=>row(i+30))},code2)).status,400);
await good('saveApplication',{eventId:'V',csvRows:Array.from({length:4},(_,i)=>row(i+30))},code2);
assert.equal((await good('read',{},code2)).registrations.length,12);
const ownIds=number=>persisted.document.registrations.filter(r=>r.schoolNumber===number).map(r=>r.id);
// Either school may submit without waiting for the other school.
await good('submit',{ids:ownIds('2')},code2);
assert(persisted.document.registrations.filter(r=>r.schoolNumber==='1').every(r=>r.status==='draft'));
assert.equal((await call('withdraw',{ids:ownIds('2')},code1)).status,400);
await good('confirmRoster',{eventId:'V',schoolNumber:'2'});
assert(persisted.document.registrations.filter(r=>r.schoolNumber==='1').every(r=>r.status==='draft'));
await good('saveApplication',{eventId:'V',csvRows:[row(99)]},code1);
await good('submit',{ids:ownIds('1')},code1);
assert.equal((await call('saveApplication',{eventId:'V',csvRows:[row(88)]},code2)).status,400);
await good('confirmRoster',{eventId:'V',schoolNumber:'1'});
await good('reopenRoster',{eventId:'V',schoolNumber:'1',note:'แก้ไขเฉพาะโรงเรียนหนึ่ง'});
assert(persisted.document.registrations.filter(r=>r.schoolNumber==='2').every(r=>r.status==='approved'));
assert.equal((await call('saveApplication',{eventId:'V',csvRows:[row(88)]},code2)).status,400);
// Older shared locks keep both confirmations but can be reopened independently.
persisted.document.rosterLocks={'V:โรงเรียนหนึ่งและโรงเรียนสอง':{eventId:'V',schools:['1','2'],count:5}};
await good('reopenRoster',{eventId:'V',schoolNumber:'1',note:'แยกล็อกเดิม'});
assert.equal(Object.values(persisted.document.rosterLocks).length,1);
assert.deepEqual(Object.values(persisted.document.rosterLocks)[0].schools,['2']);
await good('saveApplication',{eventId:'V',csvRows:[row(99)]},code1);
await good('reopenRoster',{eventId:'V',schoolNumber:'2',note:'ทดสอบการส่งไม่รออีกโรงเรียน'});
await good('delete',{ids:ownIds('1')},code1);
await good('submit',{ids:ownIds('2')},code2);
// Fresh five-team event covers every certificate outcome and exact stored templates.
snapshot.config.jointTeams={};persisted={version:persisted.version+1,document:{access:persisted.document.access}};
const settings={registrationOpen:true,tournament:'กีฬาทดสอบ',issuer:'เครือข่าย',issueDate:'2026-12-25',signer:'ผู้อำนวยการ',position:'ประธานจัดการแข่งขัน'};
await good('settings',{settings});
const template={background:'data:image/jpeg;base64,/9j/2Q==',fields:templateFields,
 editor:{background:'data:image/png;base64,AAAA',signature:{image:'data:image/png;base64,AQID',x:50,y:82,width:16}}};
const savedTemplate=await good('template',{template});
assert.deepEqual(savedTemplate.settings.template.editor,template.editor);
assert.equal((await good('read',{},code1)).settings.template,undefined);
for(let i=1;i<=5;i++){await good('saveApplication',{schoolNumber:String(i),eventId:'V',csvRows:[row(i)]});await good('confirmRoster',{eventId:'V',schoolNumber:String(i)});}
assert.equal((await call('releaseEvent',{eventId:'V'})).status,400);
const base={eventId:'V',sport:'volleyball',level:'upper',type:'boys',day:null,start:'',durationMinutes:60,field:'V1',group:'',homeScore:2,awayScore:0,published:true,scoreSets:[[25,10],[25,15]]};
snapshot.matches=[{...base,id:'V-01',stage:'group',group:'A',home:'โรงเรียนหนึ่ง',away:'โรงเรียนห้า'},{...base,id:'V-02',stage:'final',home:'โรงเรียนหนึ่ง',away:'โรงเรียนสอง'},{...base,id:'V-03',stage:'third',home:'โรงเรียนสาม',away:'โรงเรียนสี่'}];
let out=await good('releaseEvent',{eventId:'V'});assert.equal(out.certificates.length,5);assert.deepEqual(out.certificates.map(c=>c.place),[1,2,3,4,null]);assert.deepEqual(out.certificates.map(c=>c.award),[1,2,3,4,null].map(awardText));assert(!out.certificates[0].template);assert.equal(Object.keys(persisted.document.templates).length,1);
assert.equal((await good('releaseEvent',{eventId:'V'})).certificates.length,5);
const cert=out.certificates[0];const schoolTemplate=(await good('certificate',{id:cert.id},code1)).template;
assert.equal(schoolTemplate.background,template.background);
assert.equal(schoolTemplate.signatureApplied,true);
assert.equal(schoolTemplate.editor,undefined);
assert.equal(Object.values(persisted.document.templates)[0].editor,undefined);assert.equal((await call('certificate',{id:cert.id},code2)).status,400);assert.equal((await good('verify',{code:cert.code},'')).valid,true);
snapshot.matches[1].awayScore=2;snapshot.matches[1].homeScore=0;assert.equal((await good('verify',{code:cert.code},'')).valid,false);assert.equal((await call('certificate',{id:cert.id},code1)).status,400);
snapshot.config.scoreSimulation={active:true};assert.equal((await call('releaseEvent',{eventId:'V'})).status,400);
const snapshotDoc=JSON.stringify(persisted.document);assert.equal((await call('template',{template:{background:'https://bad',fields:{}}})).status,400);assert.equal(JSON.stringify(persisted.document),snapshotDoc);
assert.equal((await call('settings',{settings},'admin',1)).status,400);
const pdf=new TextDecoder().decode(imagesPdf([{jpeg:new Uint8Array([255,216,255,217]),width:1,height:1},{jpeg:new Uint8Array([255,216,255,217]),width:1,height:1}]));assert(pdf.includes('/Count 2'));assert(pdf.endsWith('%%EOF'));
assert.throws(()=>parseRosterCsv('คำนำหน้า,ชื่อ,นามสกุล,ชั้น,เลขเสื้อ\nเด็กชาย,ก,ข,ป.1,\nเด็กชาย,ก,ข,ป.1,'));
assert(!JSON.stringify((await good('read',{},code1))).includes('"hash"'));
console.log('PASS: sport quotas, atomic CSV replacement, submitted edits, confirmation/reopening locks, joint quotas and visibility, school isolation, all five award outcomes, event completion/simulation gates, idempotent issuance, template snapshots, stale results invalidation, concurrency and multipage PDF');
