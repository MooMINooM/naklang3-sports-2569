import {entriesRequest} from './entries-api.js?v=20261130-registration';
import {downloadCertificate,certificateCanvas} from './certificate-pdf.js?v=20261203-primary-petanque';
import {SPORTS,LEVELS, levelName,TYPES,escapeHtml as esc,options} from './sports-data.js?v=20261203-primary-petanque';
const labels={draft:'แบบร่าง',submitted:'รอตรวจ',approved:'อนุมัติแล้ว',rejected:'ส่งกลับแก้ไข'};
const grades={kg:['อ.1','อ.2','อ.3'],lower:['ป.1','ป.2','ป.3'],upper:['ป.4','ป.5','ป.6'],middle:['ม.1','ม.2','ม.3']};
export function parseAthleteLines(text){return text.split(/\r?\n/).filter(s=>s.trim()).map(line=>{const [first,last,grade,shirt,...extra]=line.split(line.includes('\t')?'\t':',').map(s=>s.trim());if(!first||!last||extra.length)throw Error('แต่ละบรรทัดใช้ ชื่อ,นามสกุล,ชั้น,เลขเสื้อ (ไม่ใส่คำนำหน้า)');return {first,last,grade,shirt};});}

const csvHeaders=['คำนำหน้า','ชื่อ','นามสกุล','ชั้น','เลขเสื้อ'];
export function parseRosterCsv(input){
 const source=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const rows=[];let row=[],field='',quoted=false,closed=false;
 for(let i=0;i<source.length;i++){
  const char=source[i];
  if(quoted){
   if(char!=='"'){field+=char;continue;}
   if(source[i+1]==='"'){field+='"';i++;continue;}
   quoted=false;closed=true;continue;
  }
  if(char===','||char==='\n'){
   row.push(field.trim());field='';closed=false;
   if(char==='\n'){rows.push(row);row=[];}
   continue;
  }
  if(closed||char==='"'&&field)throw Error('รูปแบบอัญประกาศใน CSV ไม่ถูกต้อง');
  if(char==='"')quoted=true;else field+=char;
 }
 if(quoted)throw Error('พบอัญประกาศที่ปิดไม่ครบใน CSV');
 row.push(field.trim());
 rows.push(row);
 const header=rows.shift();
 if(header.length!==csvHeaders.length||!csvHeaders.every((name,i)=>header[i]===name))throw Error('หัวคอลัมน์ไม่ตรงกับแม่แบบ CSV');
 const fields=['prefix','first','last','grade','shirt'];
 const names=new Set(),records=[];
 rows.forEach((values,i)=>{
  if(values.every(value=>!value))return;
  const line=i+2;
  if(values.length!==fields.length||values.slice(0,4).some(value=>!value))throw Error('แถวข้อมูล '+line+' มีคอลัมน์ไม่ครบ');
  const name=(values[1]+values[2]).normalize('NFC').replace(/\s/g,'').toLocaleLowerCase('th');
  if(names.has(name))throw Error('แถวข้อมูล '+line+' มีชื่อซ้ำในไฟล์');
  names.add(name);
  records.push(Object.fromEntries(fields.map((key,index)=>[key,values[index]])));
 });
 if(!records.length||records.length>60)throw Error('ไฟล์ต้องมีรายชื่อนักกีฬา 1–60 คน');
 return records;
}

export function mountEntries(root){
 let athleteEdit='',applicationEdit='',csvRows=[];
 let data,key='',mode='registrations',busy=false,page=1,selected=new Set(),editing=null,filter={school:'',event:'',status:'',query:''},message='',failed=false,issuedCode='';
 const title=e=>SPORTS[e.sport]+' · '+levelName(e.level,e.sport)+TYPES[e.type];
 const admin=()=>data?.role==='admin';
 const note=(text,error=false)=>{message=text;failed=error;const n=root.querySelector('[data-status]');if(n){n.textContent=text;n.dataset.error=String(error);}};
 function events(number){return data.events.filter(e=>e.level!=='middle'||data.middleSchoolNumbers.includes(String(number)));}
 function choose(label,name,values,value,placeholder){return '<label>'+label+'<select name="'+name+'">'+options(values,value,placeholder)+'</select></label>';}
 function current(){return data.registrations.filter(r=>(!filter.school||r.schoolNumber===filter.school)&&(!filter.event||r.eventId===filter.event)&&(!filter.status||r.status===filter.status)&&(!filter.query||[r.first,r.last,r.schoolName,r.coach].join(' ').includes(filter.query)));}
 function formMarkup(){const r=editing||{},number=r.schoolNumber||data.schoolNumber||data.schools[0]?.number,ev=events(number),event=ev.find(e=>e.id===r.eventId)||ev[0];return '<details class="entry-add"'+(editing?' open':'')+'><summary>'+(editing?'แก้ไขรายชื่อ':'＋ เพิ่มนักกีฬา / วางรายชื่อหลายคน')+'</summary><form data-entry-form><input type="hidden" name="id" value="'+esc(r.id||'')+'"><div class="entry-form-grid">'+
  (admin()?choose('โรงเรียน','schoolNumber',Object.fromEntries(data.schools.map(s=>[s.number,s.name])),number):'<p class="entry-owner">'+esc(data.schoolName)+'</p><input type="hidden" name="schoolNumber" value="'+esc(number)+'">')+choose('รายการแข่งขัน','eventId',Object.fromEntries(ev.map(e=>[e.id,title(e)])),event?.id)+
  choose('คำนำหน้า','prefix',Object.fromEntries(['เด็กชาย','เด็กหญิง','นาย','นางสาว'].map(s=>[s,s])),r.prefix||(event?.type==='girls'?'เด็กหญิง':'เด็กชาย'))+
  '<label>ชื่อ<input name="first" maxlength="60" value="'+esc(r.first||'')+'"></label><label>นามสกุล<input name="last" maxlength="80" value="'+esc(r.last||'')+'"></label>'+choose('ชั้นเรียน','grade',Object.fromEntries((grades[event?.level]||[]).map(g=>[g,g])),r.grade)+
  '<label>หมายเลขเสื้อ (ถ้ามี)<input name="shirt" inputmode="numeric" maxlength="3" value="'+esc(r.shirt||'')+'"></label><label>ครูผู้ฝึกสอน (ถ้ามี)<input name="coach" maxlength="100" value="'+esc(r.coach||'')+'"></label></div>'+(!editing?'<label class="entry-bulk">หรือวางรายชื่อหลายคนจาก Excel<textarea name="bulk" rows="4" placeholder="ชื่อ,นามสกุล,ชั้น,เลขเสื้อ&#10;สมชาย,ใจดี,ป.6,7"></textarea><small>หนึ่งคนต่อบรรทัด คั่นด้วยจุลภาคหรือ Tab · สูงสุด 60 คน · ใช้โรงเรียน รายการ และคำนำหน้าที่เลือกด้านบน</small></label>':'')+'<p class="entry-help">บันทึกเป็นแบบร่างก่อน แล้วเลือกส่งรายชื่อให้ผู้จัดตรวจอนุมัติ</p><div class="entry-actions"><button type="submit" class="primary">บันทึกรายชื่อ</button>'+(editing?'<button type="button" data-action="cancel-edit">ยกเลิกแก้ไข</button>':'')+'</div></form></details>';}
 function filterMarkup(){return '<form class="entry-filters" data-filter-form>'+(admin()?choose('โรงเรียน','school',Object.fromEntries(data.schools.map(s=>[s.number,s.name])),filter.school,'ทุกโรงเรียน'):'')+choose('รายการ','event',Object.fromEntries(data.events.map(e=>[e.id,title(e)])),filter.event,'ทุกรายการ')+(mode==='certificates'?'':choose('สถานะ','status',labels,filter.status,'ทุกสถานะ'))+'<label>ค้นหาชื่อ<input name="query" type="search" value="'+esc(filter.query)+'" placeholder="ชื่อหรือนามสกุล"></label><button type="submit">ค้นหา</button></form>';}
 function registrationList(){const all=current().filter(r=>!r.applicationId),pages=Math.max(1,Math.ceil(all.length/12));page=Math.min(page,pages);const rows=all.slice((page-1)*12,page*12);return '<div class="entry-selection"><label><input type="checkbox" data-select-page'+(rows.length&&rows.every(r=>selected.has(r.id))?' checked':'')+'> เลือกหน้านี้</label><span>เลือก '+selected.size+' คน</span><button type="button" data-action="submit-selected">ส่งรายชื่อที่เลือก</button>'+(admin()?'<button type="button" data-action="approve-selected">อนุมัติที่เลือก</button>':'')+'</div><div class="entry-list">'+(rows.length?rows.map(r=>'<article class="entry-row"><input type="checkbox" aria-label="เลือก '+esc(r.first+' '+r.last)+'" data-select="'+esc(r.id)+'"'+(selected.has(r.id)?' checked':'')+'><div><strong>'+esc(r.prefix+r.first+' '+r.last)+'</strong><p>'+esc(title(r))+' · '+esc(r.grade)+(r.shirt?' · เสื้อ '+esc(r.shirt):'')+'</p><small>'+esc(r.schoolName)+(r.teamName!==r.schoolName?' · ทีมร่วม '+esc(r.teamName):'')+'</small>'+(r.reviewNote?'<p class="entry-review-note">หมายเหตุ: '+esc(r.reviewNote)+'</p>':'')+'</div><div class="entry-row-actions"><span class="entry-badge '+r.status+'">'+labels[r.status]+'</span>'+(['draft','rejected'].includes(r.status)?'<button type="button" data-action="edit" data-id="'+r.id+'">แก้ไข</button><button type="button" data-action="delete" data-id="'+r.id+'">ลบ</button>':'')+(r.status==='submitted'?'<button type="button" data-action="withdraw" data-id="'+r.id+'">ถอนส่ง</button>':'')+(admin()&&r.status==='submitted'?'<button type="button" class="primary" data-action="approve" data-id="'+r.id+'">อนุมัติ</button><button type="button" data-action="reject" data-id="'+r.id+'">ส่งกลับแก้ไข</button>':'')+(admin()&&r.status==='approved'?'<button type="button" data-action="reject" data-id="'+r.id+'">ส่งกลับแก้ไข</button>':'')+'</div></article>').join(''):'<p class="empty">ยังไม่มีรายชื่อในส่วนที่เลือก</p>')+'</div><nav class="entry-pagination"><button type="button" data-action="previous"'+(page===1?' disabled':'')+'>← ก่อนหน้า</button><span>'+all.length+' คน · หน้า '+page+' / '+pages+'</span><button type="button" data-action="next"'+(page===pages?' disabled':'')+'>ถัดไป →</button></nav>';}
 function accessMarkup(){return '<details class="entry-add"><summary>รหัสเข้าใช้งานของแต่ละโรงเรียน</summary><p>สร้างรหัสแล้วส่งให้ผู้ประสานงานด้วยตนเอง รหัสใหม่จะยกเลิกรหัสเดิมทันที</p>'+(issuedCode?'<div class="access-code"><strong>รหัสใหม่ (แสดงครั้งนี้เท่านั้น)</strong><input readonly aria-label="รหัสโรงเรียนที่สร้างใหม่" value="'+esc(issuedCode)+'"><button type="button" data-action="copy-code">คัดลอกรหัส</button></div>':'')+'<div class="access-list">'+data.access.map(s=>'<div><span>'+esc(s.name)+'<small>'+(s.active?'มีรหัสแล้ว':'ยังไม่สร้างรหัส')+'</small></span><button type="button" data-action="access" data-number="'+s.number+'">'+(s.active?'เปลี่ยนรหัส':'สร้างรหัส')+'</button></div>').join('')+'</div></details>';}
 function settingsMarkup(){return '<details class="entry-add"><summary>ตั้งค่ารับสมัครและข้อมูลบนเกียรติบัตร</summary><form data-settings-form><div class="entry-form-grid"><label>สถานะรับสมัคร<select name="registrationOpen"><option value="true"'+(data.settings.registrationOpen?' selected':'')+'>เปิดรับสมัคร</option><option value="false"'+(!data.settings.registrationOpen?' selected':'')+'>ปิดรับสมัคร</option></select></label>'+[['tournament','ชื่อการแข่งขัน',180],['issuer','หน่วยงานผู้ออก',150],['signer','ชื่อผู้ลงนาม',100],['position','ตำแหน่งผู้ลงนาม',120]].map(([name,label,max])=>'<label>'+label+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(data.settings[name])+'"></label>').join('')+'<label>วันที่ออกเกียรติบัตร<input type="date" name="issueDate" value="'+esc(data.settings.issueDate)+'"></label></div><p class="entry-help">ระบบไม่สร้างลายเซ็นแทนผู้ลงนาม เว้นพื้นที่สำหรับลงนามในเอกสาร</p><button type="submit" class="primary">บันทึกการตั้งค่า</button></form></details>';}
 function certificateMarkup(){const allCertificates=data.certificates.filter(c=>(!filter.school||c.schoolNumber===filter.school)&&(!filter.event||data.events.find(e=>e.id===filter.event)?.key===[c.event.sport,c.event.level,c.event.type].join(':'))&&(!filter.query||c.name.includes(filter.query)));
 const pages=Math.max(1,Math.ceil(allCertificates.length/12));page=Math.min(page,pages);const certificates=allCertificates.slice((page-1)*12,page*12);
 return (admin()?settingsMarkup()+'<section class="entry-issue"><h3>ออกเกียรติบัตรจากรายชื่อที่อนุมัติแล้ว</h3><p>เลือกกรองโรงเรียนหรือรายการด้านล่างก่อนออกเป็นชุด</p><label>ประเภท<select data-cert-kind><option value="participation">ผู้เข้าร่วมการแข่งขัน</option><option value="award">รางวัลอันดับ 1–3 จากผลจริง</option></select></label><button type="button" class="primary" data-action="issue">ออกให้รายชื่อที่อนุมัติตามตัวกรอง</button>'+(data.simulationActive?'<p class="entry-review-note">ระบบยังมีผลจำลอง เกียรติบัตรรางวัลจะออกได้เมื่อเปลี่ยนเป็นผลจริงแล้ว</p>':'')+'</section>':'<p class="entry-help">เกียรติบัตรจะปรากฏเมื่อผู้จัดออกให้แล้ว ดาวน์โหลดเป็น PDF ได้จากปุ่มด้านล่าง</p>')+filterMarkup()+'<div class="entry-list">'+(certificates.length?certificates.map(c=>'<article class="entry-row certificate-row"><div><strong>'+esc(c.name)+'</strong><p>'+esc(c.schoolName)+' · '+esc(title(c.event))+'</p><small>'+esc(c.serial)+' · '+(c.kind==='award'?'รางวัลอันดับ '+c.place:'ผู้เข้าร่วม')+(c.revokedAt?' · เพิกถอนแล้ว':'')+'</small></div><div class="entry-row-actions">'+(!c.revokedAt?'<a class="entry-check-link" href="certificates.html?code='+encodeURIComponent(c.code)+'" target="_blank" rel="noopener">ตรวจสอบ</a><button type="button" data-action="preview" data-id="'+c.id+'">ดูตัวอย่าง</button><button type="button" class="primary" data-action="download" data-id="'+c.id+'">ดาวน์โหลด PDF</button>'+(admin()?'<button type="button" data-action="revoke" data-id="'+c.id+'">เพิกถอน</button>':''):'')+'</div></article>').join(''):'<p class="empty">ยังไม่มีเกียรติบัตรที่ออกให้ในส่วนที่เลือก</p>')+'</div><nav class="entry-pagination"><button type="button" data-action="previous"'+(page===1?' disabled':'')+'>← ก่อนหน้า</button><span>'+allCertificates.length+' ฉบับ · หน้า '+page+' / '+pages+'</span><button type="button" data-action="next"'+(page===pages?' disabled':'')+'>ถัดไป →</button></nav>';}

 function applicationMarkup(){
  if(!Array.isArray(data.athletes))return '';
  const schoolOptions=Object.fromEntries(data.schools.map(s=>[s.number,s.name]));
  const eventOptions=Object.fromEntries(data.events.map(e=>[e.id,title(e)]));
  const athleteFields=(a={})=>choose('คำนำหน้า','prefix',Object.fromEntries(['เด็กชาย','เด็กหญิง','นาย','นางสาว'].map(p=>[p,p])),a.prefix,'เลือกคำนำหน้า')+
   '<label>ชื่อ<input name="first" required maxlength="60" value="'+esc(a.first||'')+'"></label><label>นามสกุล<input name="last" required maxlength="80" value="'+esc(a.last||'')+'"></label>'+
   choose('ชั้น','grade',Object.fromEntries(Object.values(grades).flat().map(g=>[g,g])),a.grade,'เลือกชั้น')+
   '<label>เลขเสื้อ<input name="shirt" inputmode="numeric" maxlength="3" value="'+esc(a.shirt||'')+'"></label>';
  const groups=new Map();
  for(const r of data.registrations){if(!r.applicationId)continue;if(!groups.has(r.applicationId))groups.set(r.applicationId,[]);groups.get(r.applicationId).push(r);}
  const draft=groups.get(applicationEdit)||[], first=draft[0];
  const athlete=data.athletes.find(a=>a.id===athleteEdit);
  const action=(name,label,id)=>'<button type="button" data-action="'+name+'" data-id="'+esc(id)+'">'+label+'</button>';
  const csvForm='<details class="entry-add"><summary>นำเข้าใบสมัครจาก CSV</summary><button type="button" data-action="csv-template">ดาวน์โหลดแม่แบบ CSV</button><form data-csv-form><div class="entry-form-grid">'+
   (admin()?choose('โรงเรียน','schoolNumber',schoolOptions,'','เลือกโรงเรียน'):'')+choose('รายการแข่งขัน','eventId',eventOptions,'','เลือกรายการ')+
   '<label>ผู้ฝึกสอน<input name="coach" maxlength="100"></label><label>ไฟล์ CSV<input type="file" accept=".csv,text/csv" data-csv-file required></label></div><div data-csv-preview aria-live="polite"></div><button type="submit" disabled>บันทึกเป็นใบสมัครฉบับร่าง</button></form></details>';
  return csvForm+'<details class="entry-add" '+(athlete?'open':'')+'><summary>ทะเบียนนักกีฬา</summary><form data-athlete-form><div class="entry-form-grid">'+
   (admin()?choose('โรงเรียน','schoolNumber',schoolOptions,athlete?.schoolNumber,'เลือกโรงเรียน'):'')+athleteFields(athlete)+'</div><button type="submit">บันทึกทะเบียน</button>'+
   (athlete?action('cancel-athlete','ยกเลิกแก้ไข',athlete.id):'')+'</form><ul>'+data.athletes.map(a=>'<li>'+esc(a.prefix+a.first+' '+a.last+' · '+a.grade+(admin()?' · '+a.schoolName:''))+' '+action('edit-athlete','แก้ไข',a.id)+'</li>').join('')+'</ul></details>'+
   '<details class="entry-add" '+(first?'open':'')+'><summary>สร้างใบสมัครจากทะเบียนนักกีฬา</summary><form data-application-form><div class="entry-form-grid">'+
   (admin()?choose('โรงเรียน','schoolNumber',schoolOptions,first?.schoolNumber,'เลือกโรงเรียน'):'')+
   choose('รายการแข่งขัน','eventId',eventOptions,first?.eventId,'เลือกรายการ')+
   '<label>ผู้ฝึกสอน<input name="coach" maxlength="100" value="'+esc(first?.coach||'')+'"></label></div><fieldset><legend>เลือกนักกีฬา</legend>'+
   data.athletes.map(a=>'<label><input type="checkbox" name="athleteIds" value="'+esc(a.id)+'"'+(draft.some(r=>r.athleteId===a.id)?' checked':'')+'> '+esc(a.prefix+a.first+' '+a.last+' · '+a.grade+(admin()?' · '+a.schoolName:''))+'</label> ').join('')+
   '</fieldset><button type="submit">บันทึกใบสมัคร</button>'+(first?action('cancel-application','ยกเลิกแก้ไข',first.applicationId):'')+'</form></details>'+
   '<div class="entry-list">'+[...groups].filter(([,rows])=>current().some(r=>r.applicationId===rows[0].applicationId)).map(([id,rows])=>{
    const r=rows[0];
    const setting=data.jointEvents?.[r.eventKey];
    const joint=setting?.members.includes(r.schoolNumber)?setting:null;
    const own=admin()||r.schoolNumber===data.schoolNumber;
    const controls=admin()||!joint||joint.coordinator===data.schoolNumber;
    const editable=own?action('edit-application','แก้ไขใบสมัคร',id)+action('team-delete','ลบแบบร่าง',id):'';
    const buttons=['draft','rejected'].includes(r.status)?editable+(controls?action('team-submit',joint?'ส่งตรวจรวมทุกโรงเรียน':'ส่งตรวจทั้งทีม',id):''):
     r.status==='submitted'?(admin()?action('team-approve',joint?'อนุมัติรวมทุกโรงเรียน':'อนุมัติทั้งทีม',id)+action('team-reject','ส่งกลับแก้ไข',id):controls?action('team-withdraw','ถอนส่ง',id):''):admin()?action('team-reject','ส่งกลับแก้ไข',id):'';
    return '<article class="entry-row"><div><strong>'+esc(r.schoolName+' · '+title(r)+(joint?' · ทีมร่วม '+r.teamName:''))+'</strong><p>'+rows.length+' คน · '+esc(labels[r.status])+(joint?' · ผู้ประสานงาน '+esc(data.schools.find(s=>s.number===joint.coordinator)?.name||''):'')+'</p><details><summary>รายชื่อนักกีฬา</summary><ul>'+rows.map(a=>'<li>'+esc(a.prefix+a.first+' '+a.last)+'</li>').join('')+'</ul></details>'+(r.reviewNote?'<p>'+esc(r.reviewNote)+'</p>':'')+'</div><div>'+buttons+'</div></article>';
   }).join('')+'</div>';
 }
 function render(){if(!data)return;csvRows=[];root.innerHTML='<div class="entries-panel"><div class="entry-heading"><div><span class="eyebrow">'+(admin()?'สำหรับผู้จัดการแข่งขัน':esc(data.schoolName))+'</span><h2>'+(mode==='certificates'?'เกียรติบัตรและดาวน์โหลด PDF':'ลงทะเบียนนักกีฬา')+'</h2><p>'+(data.settings.registrationOpen?'เปิดรับสมัคร':'ปิดรับสมัคร')+' · รายชื่อได้รับอนุมัติ '+data.registrations.filter(r=>r.status==='approved').length+' คน</p></div><button type="button" data-action="refresh">โหลดข้อมูลใหม่</button></div><p class="entry-status" data-status role="status" data-error="'+failed+'">'+esc(message)+'</p>'+(mode==='certificates'?certificateMarkup():(admin()?accessMarkup():'')+filterMarkup()+applicationMarkup()+(data.registrations.some(r=>!r.applicationId)||!Array.isArray(data.athletes)?formMarkup()+registrationList():''))+'</div>';root.inert=busy;}
 async function request(action,payload={}){if(busy)return;busy=true;root.inert=true;note('กำลังดำเนินการ…');try{const activeKey=key;const next=await entriesRequest(action,{key,version:data?.version,...payload});if(key!==activeKey)return;data=next;athleteEdit='';applicationEdit='';selected.clear();editing=null;issuedCode=next.accessCode||'';message=next.accessCode?'คัดลอกรหัสเก็บไว้ รหัสนี้ใช้จัดการข้อมูลของ '+next.schoolName:'บันทึกเรียบร้อยแล้ว';failed=false;render();return next;}catch(error){note(error.message,true);}finally{busy=false;root.inert=false;}}
 root.addEventListener('submit',async event=>{event.preventDefault();const f=event.target,values=Object.fromEntries(new FormData(f));if(f.matches('[data-filter-form]')){filter={...filter,...values};page=1;selected.clear();render();return;}
  if(f.matches('[data-csv-form]')&&csvRows.length)await request('saveApplication',{schoolNumber:values.schoolNumber,eventId:values.eventId,coach:values.coach,csvRows});
  if(f.matches('[data-athlete-form]'))await request('saveAthlete',{...values,id:athleteEdit||undefined});
  if(f.matches('[data-application-form]'))await request('saveApplication',{...values,athleteIds:new FormData(f).getAll('athleteIds'),id:applicationEdit||undefined});
  if(f.matches('[data-entry-form]')){try{const rows=values.bulk?.trim()?parseAthleteLines(values.bulk).map(r=>({...values,...r,grade:r.grade||values.grade,id:undefined})):[values];if(await request('save',{rows})){message='บันทึกแบบร่างแล้ว เลือกรายชื่อและกดส่งตรวจ';render();}}catch(error){note(error.message,true);}}
  if(f.matches('[data-settings-form]'))await request('settings',{settings:{...values,registrationOpen:values.registrationOpen==='true'}});
 });
 root.addEventListener('change',async event=>{const el=event.target;
  if(el.matches('[data-csv-file]')){
   const form=el.form, preview=form.querySelector('[data-csv-preview]'), button=form.querySelector('[type="submit"]'),file=el.files[0];
   csvRows=[];button.disabled=true;preview.textContent='';
   if(!file)return;
   try{
    if(file.size>80000)throw Error('ไฟล์ CSV ใหญ่เกินไป');
    const rows=parseRosterCsv(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
    if(!el.isConnected||el.files[0]!==file)return;
    csvRows=rows;
    const heading=document.createElement('p');heading.textContent='พบ '+rows.length+' รายชื่อ';
    const list=document.createElement('ol');
    for(const row of rows){const li=document.createElement('li');li.textContent=row.prefix+row.first+' '+row.last+' · '+row.grade+(row.shirt?' · เสื้อ '+row.shirt:'');list.append(li);}
    preview.append(heading,list);button.disabled=false;
   }catch(error){if(el.isConnected&&el.files[0]===file)preview.textContent=error instanceof TypeError?'กรุณาบันทึกไฟล์เป็น CSV UTF-8':error.message;}
   return;
  }if(el.matches('[data-select]')){if(el.checked)selected.add(el.dataset.select);else selected.delete(el.dataset.select);root.querySelector('.entry-selection>span').textContent='เลือก '+selected.size+' คน';return;}
  if(el.matches('[data-select-page]')){const all=current().filter(r=>!r.applicationId).slice((page-1)*12,page*12);for(const r of all)el.checked?selected.add(r.id):selected.delete(r.id);render();return;}
  const f=el.closest('[data-entry-form]');if(f&&['schoolNumber','eventId'].includes(el.name)){const number=f.elements.schoolNumber.value,ev=events(number);if(el.name==='schoolNumber')f.elements.eventId.innerHTML=options(Object.fromEntries(ev.map(e=>[e.id,title(e)])),ev[0]?.id);const e=ev.find(e=>e.id===f.elements.eventId.value);f.elements.grade.innerHTML=options(Object.fromEntries((grades[e?.level]||[]).map(g=>[g,g])),grades[e?.level]?.[0]);f.elements.prefix.value=e?.type==='girls'?'เด็กหญิง':'เด็กชาย';}
 });
 root.addEventListener('click',async event=>{const button=event.target.closest('[data-action]');if(!button||busy)return;const action=button.dataset.action,id=button.dataset.id;
  if(action==='refresh'){await request('read');return;}if(action==='previous'||action==='next'){page+=action==='next'?1:-1;render();return;}
  if(action==='edit-athlete'||action==='cancel-athlete'){athleteEdit=action==='edit-athlete'?id:'';render();return;}
  if(action==='edit-application'||action==='cancel-application'){applicationEdit=action==='edit-application'?id:'';render();return;}
  if(action.startsWith('team-')){
   const ids=data.registrations.filter(r=>r.applicationId===id).map(r=>r.id);
   const op=action.slice(5);
   if(op==='delete'&&!confirm('ลบใบสมัครนี้ทั้งทีม?'))return;
   const review=op==='approve'||op==='reject';
   const noteText=op==='reject'?prompt('ระบุเหตุผลที่ส่งกลับแก้ไข'):'';
   if(noteText===null)return;
   await request(review?'review':op,{ids,status:op==='approve'?'approved':'rejected',note:noteText});return;
  }
  if(action==='csv-template'){
   const url=URL.createObjectURL(new Blob(['\uFEFF'+csvHeaders.join(',')+'\r\n'],{type:'text/csv;charset=utf-8'}));
   const link=document.createElement('a');link.href=url;link.download='naklang3-athletes.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
  }
  if(action==='cancel-edit'){editing=null;render();return;}if(action==='edit'){editing=data.registrations.find(r=>r.id===id);render();root.querySelector('[data-entry-form]').scrollIntoView({block:'start'});return;}
  if(action==='copy-code'){try{await navigator.clipboard.writeText(issuedCode);note('คัดลอกรหัสแล้ว');}catch{note('เลือกและคัดลอกรหัสจากช่องข้อความได้เลย');}return;}
  if(action==='access'){if(!confirm('สร้างรหัสใหม่สำหรับโรงเรียนนี้? รหัสเดิมจะใช้ไม่ได้'))return;await request('access',{schoolNumber:button.dataset.number});root.querySelector('.entry-add').open=true;return;}
  if(action==='delete'&&!confirm('ลบแบบร่างของนักกีฬาคนนี้?'))return;
  if(['delete','withdraw'].includes(action)){await request(action,{ids:[id]});return;}
  if(action==='submit-selected'||action==='approve-selected'){if(!selected.size){note('เลือกรายชื่อก่อน',true);return;}await request(action==='submit-selected'?'submit':'review',{ids:[...selected],status:'approved'});return;}
  if(action==='approve'||action==='reject'){const noteText=action==='reject'?prompt('ระบุเหตุผลที่ส่งกลับแก้ไข'):'';if(noteText===null)return;await request('review',{ids:[id],status:action==='approve'?'approved':'rejected',note:noteText});return;}
  if(action==='issue'){const ids=current().filter(r=>r.status==='approved').map(r=>r.id);if(!ids.length){note('ไม่มีรายชื่อที่อนุมัติตรงกับตัวกรอง',true);return;}if(!confirm('ออกเกียรติบัตรให้ '+ids.length+' รายชื่อ ตามประเภทและตัวกรองที่เลือก?'))return;await request('issue',{ids,kind:root.querySelector('[data-cert-kind]').value});return;}
  if(action==='revoke'){if(confirm('เพิกถอนเกียรติบัตรฉบับนี้? ไฟล์เดิมจะตรวจสอบพบว่าเพิกถอนแล้ว'))await request('revoke',{id});return;}
  if(action==='download'||action==='preview'){busy=true;root.inert=true;note('กำลังเตรียมเกียรติบัตร…');try{const c=await entriesRequest('certificate',{key,id});if(action==='download')await downloadCertificate(c);else{const canvas=await certificateCanvas(c);const dialog=document.createElement('dialog');dialog.className='certificate-preview';const close=document.createElement('button');close.textContent='ปิดตัวอย่าง';close.onclick=()=>{dialog.close();dialog.remove();};dialog.append(close,canvas);document.body.append(dialog);dialog.showModal();}note(action==='download'?'ดาวน์โหลดเกียรติบัตร PDF แล้ว':'');}catch(e){note(e.message,true);}finally{busy=false;root.inert=false;}}
 });
 return {async open(view,credential){const nextMode=view==='certificates'?'certificates':'registrations';if(mode!==nextMode){page=1;selected.clear();filter.status='';}mode=nextMode;if(key!==credential||!data){key=credential;root.innerHTML='<p role="status">กำลังโหลดระบบลงทะเบียน…</p>';try{const activeKey=key;const result=await entriesRequest('read',{key});if(key!==activeKey)return false;data=result;}catch(e){root.innerHTML='<p role="alert">'+esc(e.message)+'</p>';return false;}}render();return true;},reset(){data=null;athleteEdit='';applicationEdit='';key='';issuedCode='';root.replaceChildren();}};
}

