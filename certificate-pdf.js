import {SPORTS,LEVELS, levelName,TYPES} from './sports-data.js?v=20261203-primary-petanque';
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
export async function certificateCanvas(c) {
 await document.fonts.load('600 40px "Noto Sans Thai"');await document.fonts.ready;
 const canvas=document.createElement('canvas');canvas.width=2380;canvas.height=1684;const x=canvas.getContext('2d');
 x.fillStyle='#fff';x.fillRect(0,0,2380,1684);
 if(c.template?.background){
  const img=await loadBackground(c.template.background);x.drawImage(img,0,0,2380,1684);
  const date=c.settings.issueDate?new Date(c.settings.issueDate+'T12:00:00+07:00').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'}):'';
  const values={name:c.name,schoolName:c.schoolName,award:c.award||awardText(c.place),event:SPORTS[c.event.sport]+' '+levelName(c.event.level,c.event.sport)+' '+TYPES[c.event.type],date:date?'ให้ไว้ ณ วันที่ '+date:'',serial:'เลขที่ '+c.serial,code:'รหัสตรวจสอบ '+c.code};
  for(const [key,f] of Object.entries(c.template.fields)){let size=f.size*23.8;const text=values[key]||'';while(size>14){x.font='600 '+size+'px "Noto Sans Thai",sans-serif';if(x.measureText(text).width<=f.width*23.8)break;size--;}x.fillStyle=f.color;x.textAlign='center';x.fillText(text,f.x*23.8,f.y*16.84);}
  return canvas;
 }
 x.strokeStyle='#173d6c';x.lineWidth=16;x.strokeRect(55,55,2270,1574);x.strokeStyle='#ba9444';x.lineWidth=4;x.strokeRect(82,82,2216,1520);x.strokeRect(99,99,2182,1486);
 const line=(text,y,size=44,color='#234264',weight=400,max=2050)=>{while(size>18){x.font=weight+' '+size+'px "Noto Sans Thai",sans-serif';if(x.measureText(text).width<=max)break;size--;}x.fillStyle=color;x.textAlign='center';x.fillText(text,1190,y);};
 line(c.settings.issuer,245,44,'#33516e',600);line('เกียรติบัตร',440,136,'#a67e28',700);line('มอบให้ไว้เพื่อแสดงว่า',548,42);
 line(c.name,710,82,'#123d72',700);line(c.schoolName,800,46,'#234264',500);
 line(c.award||awardText(c.place),935,57,'#173e68',600);
 line(SPORTS[c.event.sport]+' · '+levelName(c.event.level,c.event.sport)+TYPES[c.event.type],1025,54,'#173e68',600);
 line(c.settings.tournament,1110,42);const date=new Date(c.settings.issueDate+'T12:00:00+07:00').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'});
 line('ให้ไว้ ณ วันที่ '+date,1190,38);x.strokeStyle='#667d93';x.lineWidth=2;x.beginPath();x.moveTo(940,1360);x.lineTo(1440,1360);x.stroke();
 line('('+c.settings.signer+')',1420,40);line(c.settings.position,1480,35);
 x.textAlign='left';x.fillStyle='#546b82';x.font='26px "Noto Sans Thai",sans-serif';x.fillText('เลขที่ '+c.serial,140,1535);x.textAlign='right';x.fillText('รหัสตรวจสอบ '+c.code,2240,1535);
 line('ตรวจสอบเกียรติบัตร: moominoom.github.io/naklang3-sports-2569/certificates.html',1576,22,'#65788a');
 return canvas;
}
export async function downloadCertificate(c){const canvas=await certificateCanvas(c),data=atob(canvas.toDataURL('image/jpeg',.96).split(',')[1]);const bytes=Uint8Array.from(data,char=>char.charCodeAt(0));const blob=new Blob([imagePdf(bytes,canvas.width,canvas.height)],{type:'application/pdf'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=c.serial.replaceAll('/','-')+'-'+c.name.replace(/[\\/:*?"<>|]/g,'')+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}

export async function downloadCertificates(certificates){if(!certificates.length)return;const images=[];for(const c of certificates){const canvas=await certificateCanvas(c),data=atob(canvas.toDataURL('image/jpeg',.92).split(',')[1]);images.push({jpeg:Uint8Array.from(data,ch=>ch.charCodeAt(0)),width:canvas.width,height:canvas.height});canvas.width=canvas.height=1;}const url=URL.createObjectURL(new Blob([imagesPdf(images)],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='เกียรติบัตรรวม-'+certificates.length+'-ฉบับ.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
