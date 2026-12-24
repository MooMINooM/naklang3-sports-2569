import assert from 'node:assert/strict';
import {ensureCertificateNumbers} from '../supabase/functions/naklang3-entries/handler.js';
import {certificateLines} from '../certificate-pdf.js';
import {templateFields} from '../supabase/functions/naklang3-entries/template-fields.js';
const doc={certificates:[{registrationId:'legacy',serial:'NK3/2569/00001'}],registrations:[{id:'a'},{id:'b'}]};
ensureCertificateNumbers(doc);
assert.equal(doc.certificateNumbers.a,'NK3/2569/00002');assert.equal(doc.certificateNumbers.b,'NK3/2569/00003');
doc.registrations=[{id:'b'},{id:'c'}];ensureCertificateNumbers(doc);
assert.equal(doc.certificateNumbers.b,'NK3/2569/00003');assert.equal(doc.certificateNumbers.c,'NK3/2569/00004');
ensureCertificateNumbers(doc);assert.equal(doc.nextCertificateNumber,5);
assert.equal(templateFields.serial.x,6);assert.equal(templateFields.serial.y,7);assert.ok(!('code' in templateFields));
const lines=certificateLines({serial:doc.certificateNumbers.b,code:'hidden',event:{sport:'football',level:'kg',type:'boys'}});
assert.equal(lines.serial,'เลขที่ NK3/2569/00003');assert.ok(!('code' in lines));
console.log('PASS: automatic unique serials, stable after deletion/reorder, reserve legacy serials, no displayed verification code, upper-left placement');

const eventName = (sport,level,type,disciplineLabel) => certificateLines({event:{sport,level,type,disciplineLabel}}).event;
for (const [level,division,count] of [
 ['kg','อนุบาล',5], ['lower','ประถมศึกษาตอนต้น',7], ['upper','ประถมศึกษาตอนปลาย',7], ['middle','มัธยมศึกษาตอนต้น',7],
]) {
 for (const [type,label] of [['boys','ชาย'],['girls','หญิง']]) {
  assert.equal(eventName('football',level,type),'รายการฟุตบอล '+count+' คน รุ่น'+division+' ประเภท'+label);
 }
}
for (const [sport,name] of [['volleyball','วอลเลย์บอล'],['takraw','ตะกร้อ'],['petanque','เปตอง']]) {
 assert.equal(eventName(sport,'upper','girls'),'รายการ'+name+' รุ่นประถมศึกษา ประเภทหญิง');
 assert.equal(eventName(sport,'middle','boys'),'รายการ'+name+' รุ่นมัธยมศึกษาตอนต้น ประเภทชาย');
}
assert.equal(eventName('athletics','kg','girls','วิ่งทางตรง 50 เมตร'),'รายการวิ่ง 50 เมตร รุ่นอนุบาล ประเภทหญิง');
assert.equal(eventName('athletics','upper','boys','วิ่งผลัด 4×100 เมตร'),'รายการวิ่งผลัด 4 × 100 เมตร รุ่นประถมศึกษาตอนปลาย ประเภทชาย');
