import {teamName} from './domain.js';
export const rosterLimit=e=>e.sport==='athletics'?(e.discipline==='relay'?4:e.level==='middle'?2:1):e.sport==='football'?(e.level==='kg'?10:15):e.sport==='volleyball'?12:5;
export const rosterKey=(snapshot,r)=>r.eventId+':'+teamName(snapshot,String(r.schoolNumber),r);
export const schoolRosterKey=(snapshot,r)=>r.eventId+':'+snapshot.config.teamNumbers[String(r.schoolNumber)];
// Preserve existing confirmations, splitting older shared locks by school.
export function normalizeRosterLocks(doc,snapshot){
 const locks={};
 for(const lock of Object.values(doc.rosterLocks||{}))for(const number of lock.schools){
  const rows=doc.registrations.filter(r=>r.eventId===lock.eventId&&String(r.schoolNumber)===String(number));
  if(rows.length)locks[schoolRosterKey(snapshot,{eventId:lock.eventId,schoolNumber:number})]={...lock,schools:[String(number)],count:rows.length};
 }
 doc.rosterLocks=locks;
}
export function assertUnlocked(doc,snapshot,rows){for(const r of rows)if(doc.rosterLocks?.[schoolRosterKey(snapshot,r)]||Object.values(doc.rosterLocks||{}).some(l=>l.eventId===r.eventId&&l.schools.includes(String(r.schoolNumber))))throw Error('ผู้จัดยืนยันรายชื่อแล้ว ต้องให้ผู้จัดเปิดแก้ไขก่อน');}
export function validateQuotas(doc,snapshot,keys){const groups=new Map();for(const r of doc.registrations){const key=rosterKey(snapshot,r);if(keys&&!keys.has(key))continue;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}for(const rows of groups.values()){const max=rosterLimit(rows[0]);if(rows.length>max)throw Error('รายการนี้ส่งรายชื่อได้ไม่เกิน '+max+' คนต่อทีม รวมสมาชิกทีมร่วม');const names=new Set();for(const r of rows){if(names.has(r.nameKey))throw Error('มีรายชื่อนักกีฬาซ้ำในทีมเดียวกัน');names.add(r.nameKey);}}}
export function validateRelaySubmission(rows, registrations) {
 const relays = rows.filter(row => row.sport === 'athletics' && row.discipline === 'relay');
 if (relays.some(row => registrations.filter(other => other.eventId === row.eventId &&
   other.schoolNumber === row.schoolNumber).length !== 4)) {
   throw Error('วิ่งผลัดต้องมีรายชื่อครบ 4 คนก่อนส่งหรือยืนยัน');
 }
}
export const awardText=place=>({1:'ชนะเลิศ',2:'รองชนะเลิศอันดับที่ 1',3:'รองชนะเลิศอันดับที่ 2',4:'รองชนะเลิศอันดับที่ 3'}[place]||'เข้าร่วมการแข่งขัน');
import {templateFields} from './template-fields.js';
export {templateFields} from './template-fields.js';
export function validateTemplate(raw){if(!raw||typeof raw.background!=='string'||raw.background.length>1100000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(raw.background))throw Error('ใช้รูป JPG PNG หรือ WebP ขนาดไม่เกิน 800 KB หลังย่อ');const fields={};for(const [name,fallback] of Object.entries(templateFields)){const v={...fallback,...raw.fields?.[name]};if(!['x','y','size','width'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k]))||v.x<0||v.x>100||v.y<0||v.y>100||v.size<.5||v.size>8||v.width<5||v.width>100||!/^#[0-9a-f]{6}$/i.test(v.color))throw Error('ตำแหน่งข้อความบนเกียรติบัตรไม่ถูกต้อง');fields[name]=v;}return {background:raw.background,fields};}
