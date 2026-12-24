import {templateFields} from './supabase/functions/naklang3-entries/template-fields.js?v=20261204-certificate-serial';
import {certificateIssuer,certificateTournament,certificateIntro,certificateWish} from './supabase/functions/naklang3-entries/certificate-wording.js?v=20261203-certificate-wording';
import {SPORTS,TYPES} from './sports-data.js?v=20261203-primary-petanque';
const encoder=new TextEncoder();
export function imagesPdf(images) {
 const parts=[],offsets=[0];let size=0;
 const add=value=>{const bytes=typeof value==='string'?encoder.encode(value):value;parts.push(bytes);size+=bytes.length;};
 const object=(id,value)=>{offsets[id]=size;add(id+' 0 obj\n');add(value);add('\nendobj\n');};
 add('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,'<< /Type /Pages /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] /Count '+images.length+' >>');
 images.forEach(({jpeg,width,height},i)=>{const page=3+i*3,img=page+1,content=page+2;
 object(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Image '+img+' 0 R >> >> /Contents '+content+' 0 R >>');
 offsets[img]=size;add(img+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');add(jpeg);add('\nendstream\nendobj\n');
 const stream='q\n841.89 0 0 595.28 0 0 cm\n/Image Do\nQ\n';object(content,'<< /Length '+encoder.encode(stream).length+' >>\nstream\n'+stream+'endstream');});
 const xref=size,count=3+images.length*3;add('xref\n0 '+count+'\n0000000000 65535 f \n');for(let i=1;i<count;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');
 const pdf=new Uint8Array(size);let cursor=0;for(const p of parts){pdf.set(p,cursor);cursor+=p.length;}return pdf;
}
export const imagePdf=(jpeg,width,height)=>imagesPdf([{jpeg,width,height}]);
export const awardText=place=>({1:'ชนะเลิศ',2:'รองชนะเลิศอันดับที่ 1',3:'รองชนะเลิศอันดับที่ 2',4:'รองชนะเลิศอันดับที่ 3'}[place]||'เข้าร่วมการแข่งขัน');
async function loadBackground(src){if(!/^data:image\/(jpeg|png|webp);base64,/.test(src))throw Error('รูปพื้นหลังไม่ถูกต้อง');const img=new Image();img.src=src;await img.decode();return img;}
async function drawSignature(canvas, signature) {
 const image = await loadBackground(signature.image);
 const scale = Math.min(canvas.width * signature.width / 100 / image.width, canvas.height * .14 / image.height);
 const width = image.width * scale, height = image.height * scale;
 canvas.getContext('2d').drawImage(image, canvas.width * signature.x / 100 - width / 2,
  canvas.height * signature.y / 100 - height, width, height);
}

export async function signedCertificateBackground(background, signature) {
 const canvas = document.createElement('canvas');
 canvas.width = 2380;
 canvas.height = 1684;
 const context = canvas.getContext('2d');
 context.fillStyle = '#fff';
 context.fillRect(0, 0, canvas.width, canvas.height);
 context.drawImage(await loadBackground(background), 0, 0, canvas.width, canvas.height);
 await drawSignature(canvas, signature);
 for (const quality of [.94, .86, .75, .6, .45]) {
  const image = canvas.toDataURL('image/jpeg', quality);
  if (image.length <= 1050000) return image;
 }
 throw Error('รูปพื้นหลังพร้อมลายเซ็นมีขนาดใหญ่เกินไป');
}

const certificateDivisions = {
 kg: 'อนุบาล',
 lower: 'ประถมศึกษาตอนต้น',
 upper: 'ประถมศึกษาตอนปลาย',
 middle: 'มัธยมศึกษาตอนต้น',
};

function certificateEventName({sport, level, type, disciplineLabel}) {
 const title = sport === 'football' ? 'ฟุตบอล ' + (level === 'kg' ? 5 : 7) + ' คน'
  : sport === 'athletics' ? (disciplineLabel || 'กรีฑา').replace(/^วิ่งทางตรง /, 'วิ่ง ').replace(/(\d)×(\d)/g, '$1 × $2')
  : SPORTS[sport];
 const division = level === 'upper' && ['volleyball', 'takraw', 'petanque'].includes(sport)
  ? 'ประถมศึกษา' : certificateDivisions[level];
 return ['รายการ' + title, 'รุ่น' + division, 'ประเภท' + TYPES[type]].join(' ');
}

export function certificateLines(c){
 const settings=c.settings||{},school=String(c.schoolName||''),award=c.award||awardText(c.place);
 const date=settings.issueDate?new Date(settings.issueDate+'T12:00:00+07:00').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'}):'.........................................................';
 const tournament=settings.tournament||certificateTournament;
 return {issuer:settings.issuer||certificateIssuer,intro:certificateIntro,name:c.name||'..................................................................',schoolName:'นักเรียน'+(school.startsWith('โรงเรียน')?'':'โรงเรียน')+school,
  award:[1,2,3,4].includes(c.place)?'ได้รับรางวัล'+award:'ได้เข้าร่วมการแข่งขัน',
  event:certificateEventName(c.event),
  tournament:tournament.startsWith('ใน')?tournament:'ใน'+tournament,wish:certificateWish,date:'ให้ไว้ ณ วันที่ '+date,
  signature:'..................................',signer:'('+(settings.signer||'ชื่อผู้ลงนาม')+')',position:settings.position||'ตำแหน่งผู้ลงนาม',
  serial:'เลขที่ '+c.serial};
}
export async function certificateCanvas(c) {
 await document.fonts.load('600 40px "Noto Sans Thai"');await document.fonts.ready;
 const canvas=document.createElement('canvas');canvas.width=2380;canvas.height=1684;const x=canvas.getContext('2d');
 x.fillStyle='#fff';x.fillRect(0,0,2380,1684);
 if(c.template?.background){const img=await loadBackground(c.template.background);x.drawImage(img,0,0,2380,1684);}
 else {x.strokeStyle='#173d6c';x.lineWidth=16;x.strokeRect(55,55,2270,1574);x.strokeStyle='#ba9444';x.lineWidth=4;x.strokeRect(82,82,2216,1520);}
 const values=certificateLines(c),fields={...templateFields,...c.template?.fields};fields.serial={...templateFields.serial,...fields.serial,x:6,y:7};
 if(c.template?.signature) await drawSignature(canvas, c.template.signature);
 for(const [key,f] of Object.entries(fields)){if(!Object.hasOwn(templateFields,key)||key==='signature'&&(c.template?.signature||c.template?.signatureApplied))continue;let size=f.size*23.8;const text=values[key]||'';while(size>14){x.font='600 '+size+'px "Noto Sans Thai",sans-serif';if(x.measureText(text).width<=f.width*23.8)break;size--;}x.fillStyle=f.color;x.textAlign=key==='serial'?'left':'center';x.fillText(text,f.x*23.8,f.y*16.84);}
 return canvas;
}
export async function downloadCertificate(c){const canvas=await certificateCanvas(c),data=atob(canvas.toDataURL('image/jpeg',.96).split(',')[1]);const bytes=Uint8Array.from(data,char=>char.charCodeAt(0));const blob=new Blob([imagePdf(bytes,canvas.width,canvas.height)],{type:'application/pdf'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=c.serial.replaceAll('/','-')+'-'+c.name.replace(/[\\/:*?"<>|]/g,'')+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}

export async function downloadCertificates(certificates){if(!certificates.length)return;const images=[];for(const c of certificates){const canvas=await certificateCanvas(c),data=atob(canvas.toDataURL('image/jpeg',.92).split(',')[1]);images.push({jpeg:Uint8Array.from(data,ch=>ch.charCodeAt(0)),width:canvas.width,height:canvas.height});canvas.width=canvas.height=1;}const url=URL.createObjectURL(new Blob([imagesPdf(images)],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='เกียรติบัตรรวม-'+certificates.length+'-ฉบับ.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
