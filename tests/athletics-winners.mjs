import assert from 'node:assert/strict';
import {createHandler,hash} from '../supabase/functions/naklang3-entries/handler.js';
const snapshot={admin_key_hash:await hash('admin'),config:{teamNumbers:{1:'โรงเรียนหนึ่ง',2:'โรงเรียนสอง'},middleSchoolNumbers:['1','2'],jointTeams:{}},events:[{id:'V',sport:'volleyball',level:'upper',type:'boys'}],matches:[]};let state={version:1,document:{}};
const handler=createHandler({snapshot:async()=>structuredClone(snapshot),read:async()=>structuredClone(state),commit:async(v,d)=>{if(v!==state.version)return false;state={version:v+1,document:structuredClone(d)};return true;}});
async function call(action,payload={},key='admin'){const res=await handler(new Request('http://test',{method:'POST',body:JSON.stringify({action,key,expectedVersion:state.version,...payload})}));return {status:res.status,...await res.json()};}
const a=(await call('access',{schoolNumber:'1'})).value.accessCode;
const b=(await call('access',{schoolNumber:'2'})).value.accessCode;
const sprint='ATH-middle-sprint-boys',relay='ATH-middle-relay-boys';
function registration(id,schoolNumber='1',eventId=sprint,status='approved'){
 return {id,schoolNumber,eventId,eventKey:"athletics:middle:boys",status,schoolName:snapshot.config.teamNumbers[schoolNumber],sport:'athletics',
  level:'middle',type:'boys',discipline:eventId===relay?'relay':'sprint',prefix:'เด็กชาย',first:id,last:'ทดสอบ'};
}
state.document.registrations=[registration('one'),registration('two'),registration('three','2'),registration('draft','2',sprint,'draft'),
 ...['r1','r2','r3','r4'].map(id=>registration(id,'1',relay))];
const save=(order,eventId=sprint,key='admin')=>call('saveAthleticsResult',{eventId,round:'winners',order},key);
const certificates=async key=>(await call('read',{},key)).value.certificates;
assert.deepEqual(await certificates(a),[]);
assert.equal((await save(['one','one',null,null])).status,400);
assert.equal((await save(['draft',null,null,null])).status,400);
assert.equal((await save(['r1',null,null,null])).status,400);
assert.equal((await save(['one',null,null,null],sprint,a)).status,403);
const order=['two',null,'three',null];
const result=await save(order);
assert.equal(result.status,200);
assert.deepEqual(result.value.events.find(e=>e.id===sprint).winners,order);
const race=(await call('athletics',{},'')).value.events.find(e=>e.id===sprint);
assert.equal(race.final.rows[2].place,3);
assert.equal(race.final.rows[2].school,'โรงเรียนสอง');
assert(!JSON.stringify(race).includes('ทดสอบ'));
assert(!race.entrants);
const list=await certificates(a);
assert.equal(list.length,1);
const [c]=list;
assert.equal(c.registrationId,'two');
assert.equal(c.place,1);
assert.equal(c.event.disciplineLabel,'วิ่งทางตรง 100 เมตร');
assert.equal((await call('certificate',{id:c.id},a)).status,200);
assert.equal((await call('certificate',{id:c.id},b)).status,400);
assert.equal((await call('certificate',{id:'participation:one'},a)).status,400);
assert.equal((await call('verify',{code:c.code},'')).value.valid,true);
await save(['one','two',null,null]);
assert.equal((await call('verify',{code:c.code},'')).value,null);
assert.equal((await certificates(a)).length,2);
await save([null,null,null,null]);
assert.equal((await call('certificate',{id:c.id},a)).status,400);
assert.equal((await save([null,'relay:1',null,null],relay)).status,200);
const team=await certificates(a);
assert.equal(team.length,4);
assert(team.every(c=>c.place===2&&c.eventId===relay));
state.document.registrations.at(-1).id='replacement';
assert.deepEqual(await certificates(a),[]);
console.log('PASS athletics table, access, public privacy, winner certificates, invalidation and relay roster');
