export const csvHeaders=['คำนำหน้า','ชื่อ','นามสกุล','ชั้น','เลขเสื้อ'];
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

