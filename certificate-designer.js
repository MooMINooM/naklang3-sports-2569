import {certificateCanvas} from './certificate-pdf.js?v=20261204-certificate-serial';
import {templateFields} from './supabase/functions/naklang3-entries/template-fields.js?v=20261204-certificate-serial';
import {options} from './sports-data.js';
const labels={issuer:'ชื่อหน่วยงาน',intro:'ข้อความมอบเกียรติบัตร',tournament:'ชื่อการแข่งขันและปีการศึกษา',wish:'คำอวยพร',signature:'เส้นลงนาม',signer:'ชื่อผู้ลงนาม',position:'ตำแหน่งผู้ลงนาม',name:'ชื่อ–นามสกุล',schoolName:'โรงเรียน',award:'รางวัล',event:'รายการแข่งขัน',date:'วันที่'};
async function decodePicture(file){
 if(typeof createImageBitmap==='function'){try{return await createImageBitmap(file);}catch{}}
 const url=URL.createObjectURL(file),img=new Image();
 try{img.src=url;await img.decode();return img;}catch{throw Error('อ่านรูปนี้ไม่ได้ กรุณาใช้ไฟล์ JPG PNG หรือ WebP');}finally{URL.revokeObjectURL(url);}
}
export async function prepareCertificateBackground(file){
 if(file.size>12000000)throw Error('ใช้รูปไม่เกิน 12 MB');
 if(!/^image\/(jpeg|png|webp)$/.test(file.type)&&! /\.(jpe?g|png|webp)$/i.test(file.name))throw Error('ใช้ไฟล์รูป JPG PNG หรือ WebP');
 const bitmap=await decodePicture(file),canvas=document.createElement('canvas');
 try{
  if(!bitmap.width||!bitmap.height||bitmap.height/bitmap.width>2||bitmap.height/bitmap.width<.15)throw Error('สัดส่วนรูปไม่เหมาะสม ใช้ภาพเกียรติบัตรแนวนอน');
  for(const width of [2000,1600,1200]){
   canvas.width=width;canvas.height=Math.round(bitmap.height/bitmap.width*width);
   const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   for(const quality of [.9,.8,.7,.6,.5,.4]){const background=canvas.toDataURL('image/jpeg',quality);if(background.length<=1050000)return background;}
  }
  throw Error('รูปมีขนาดใหญ่เกินไป กรุณาใช้รูปที่มีรายละเอียดน้อยลง');
 }finally{bitmap.close?.();}
}
export function mountCertificateDesigner(root,settings,onSave){
 let template=structuredClone(settings.template||{background:'',fields:templateFields}),selected='name',sequence=0,uploadSequence=0,preparing=false,saving=false;
 template.fields={...templateFields,...template.fields};delete template.fields.code;
 root.innerHTML='<section class="entry-add"><h3>พื้นหลังและตำแหน่งข้อความเกียรติบัตร</h3><p>รูปพื้นหลัง A4 แนวนอน ระบบเติมชื่อ โรงเรียน รางวัล วันที่ และผู้ลงนามให้ โดยรักษาตำแหน่งข้อความเมื่อเปลี่ยนรูป</p><div class="background-tools"><label>เลือกรูปพื้นหลังใหม่ JPG / PNG / WebP (ไม่เกิน 12 MB)<input data-background type="file" accept="image/jpeg,image/png,image/webp"></label><p data-template-note role="status" aria-live="polite"></p></div><div data-template-preview class="template-canvas"></div><form data-template-editor><div class="entry-form-grid"><label>ข้อความที่ปรับ<select data-template-field>'+options(labels,'name')+'</select></label>'+[['x','ตำแหน่งแนวนอน (%)',0,100],['y','ตำแหน่งแนวตั้ง (%)',0,100],['size','ขนาดตัวอักษร (% ของความกว้าง)',.5,8],['width','ความกว้างข้อความสูงสุด (%)',5,100]].map(([n,label,min,max])=>'<label>'+label+'<input data-layout="'+n+'" type="number" step="0.1" min="'+min+'" max="'+max+'" required></label>').join('')+'<label>สีข้อความ<input type="color" data-layout="color"></label></div><button class="primary" type="submit" data-save-template>บันทึกแม่แบบเกียรติบัตร</button></form></section>';
 const controls=[...root.querySelectorAll('[data-layout]')],message=root.querySelector('[data-template-note]'),preview=root.querySelector('[data-template-preview]'),input=root.querySelector('[data-background]'),save=root.querySelector('[data-save-template]');
 const note=(text,error=false)=>{message.textContent=text;message.dataset.error=String(error);};
 const updateSave=()=>{save.disabled=preparing||saving||!template.background;save.textContent=preparing?'กำลังเตรียมรูป…':saving?'กำลังบันทึก…':'บันทึกแม่แบบเกียรติบัตร';};
 const showControls=()=>controls.forEach(c=>c.value=template.fields[selected][c.dataset.layout]);
 async function previewTemplate(immediate=false){
  const seq=++sequence;
  if(!template.background){preview.textContent='เลือกรูปพื้นหลังเพื่อดูตัวอย่าง';return;}
  // Display the new background at once, without waiting for web fonts or text rendering.
  if(immediate){const img=new Image();img.src=template.background;img.alt='ตัวอย่างพื้นหลังใหม่';img.style.cssText='display:block;width:100%;height:auto;aspect-ratio:297/210;object-fit:fill';preview.replaceChildren(img);}
  try{
   const canvas=await certificateCanvas({name:'เด็กหญิงตัวอย่าง นักกีฬาดีเด่น',schoolName:'โรงเรียนบ้านภูพระโนนผักหวาน',award:'รองชนะเลิศอันดับที่ 3',event:{sport:'volleyball',level:'upper',type:'girls'},serial:'NK3/2569/00001',settings,template:structuredClone(template)});
   if(seq===sequence&&root.isConnected)preview.replaceChildren(canvas);
  }catch(e){if(seq===sequence)note('รูปพร้อมแล้ว แต่แสดงข้อความตัวอย่างไม่ได้: '+e.message,true);}
 }
 root.querySelector('[data-template-field]').addEventListener('change',e=>{selected=e.target.value;showControls();});
 controls.forEach(c=>c.addEventListener('input',()=>{if(c.type!=='color'&&!c.checkValidity())return;template.fields[selected][c.dataset.layout]=c.type==='color'?c.value:Number(c.value);previewTemplate();}));
 input.addEventListener('click',()=>{input.value='';});
 input.addEventListener('change',async()=>{
  const file=input.files[0];if(!file)return;
  const current=++uploadSequence;preparing=true;sequence++;updateSave();note('กำลังเตรียมรูป '+file.name+'…');
  try{
   const background=await prepareCertificateBackground(file);
   if(current!==uploadSequence||!root.isConnected)return;
   template.background=background;note('เปลี่ยนเป็น '+file.name+' แล้ว · กดบันทึกแม่แบบเพื่อใช้งาน');previewTemplate(true);
  }catch(error){if(current===uploadSequence)note(error.message,true);}
  finally{if(current===uploadSequence){preparing=false;updateSave();}}
 });
 root.querySelector('form').addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();if(preparing||saving)return;if(!template.background){note('เลือกรูปพื้นหลังก่อน',true);return;}
  saving=true;updateSave();note('กำลังบันทึกแม่แบบ…');
  try{const result=await onSave(structuredClone(template));if(root.isConnected)note(result===undefined?'บันทึกไม่สำเร็จ ดูข้อความแจ้งเตือนด้านบนแล้วลองใหม่':'บันทึกแม่แบบแล้ว',result===undefined);}
  catch(error){note(error.message||'บันทึกไม่สำเร็จ กรุณาลองใหม่',true);}finally{saving=false;updateSave();}
 });
 showControls();updateSave();previewTemplate(true);
}
