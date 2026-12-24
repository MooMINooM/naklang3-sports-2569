import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('https://fonts.googleapis.com/**',r=>r.abort());
await page.goto('http://127.0.0.1:8765/registration.html');
await page.evaluate(async()=>{
 const {mountCertificateDesigner}=await import('/certificate-designer.js');
 const {templateFields}=await import('/supabase/functions/naklang3-entries/template-fields.js');
 const c=document.createElement('canvas');c.width=1000;c.height=707;c.getContext('2d').fillStyle='red';c.getContext('2d').fillRect(0,0,1000,707);
 window.bgSettings={template:{background:c.toDataURL(),fields:{...templateFields,name:{...templateFields.name,x:42,y:44}}}};
 document.body.innerHTML='<main id="designer"></main>';
 window.mountBg=()=>mountCertificateDesigner(document.getElementById('designer'),window.bgSettings,async template=>{window.savedBg=template;window.bgSettings={template};return {ok:true};});window.mountBg();
 const original=window.createImageBitmap;window.createImageBitmap=async file=>{if(file.name==='slow.png')await new Promise(r=>setTimeout(r,350));return original(file);};
});
await page.locator('.template-canvas canvas').waitFor();
const picture=async(color,type='image/png')=>Buffer.from(await page.evaluate(([color,type])=>{const c=document.createElement('canvas');c.width=1400;c.height=990;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,1400,990);return c.toDataURL(type).split(',')[1];},[color,type]),'base64');
// A slow font request must not keep the old background on screen.
await page.evaluate(()=>{const load=document.fonts.load.bind(document.fonts);document.fonts.load=()=>new Promise(resolve=>{window.releaseBgFont=()=>{document.fonts.load=load;resolve([]);};});});
// Change an existing background, preserving the organizer's text positions.
await page.locator('[data-background]').setInputFiles({name:'replacement.png',mimeType:'image/png',buffer:await picture('blue')});
await page.waitForFunction(()=>document.querySelector('[data-template-note]')?.textContent.includes('เปลี่ยนเป็น replacement.png'));
await page.locator('.template-canvas img').waitFor();assert(await page.evaluate(()=>document.querySelector('.template-canvas img').src!==window.bgSettings.template.background));await page.evaluate(()=>window.releaseBgFont());
await page.waitForFunction(()=>{const c=document.querySelector('.template-canvas canvas');return c&&c.getContext('2d').getImageData(10,10,1,1).data[2]>220;});
assert.equal(await page.locator('[data-layout=x]').inputValue(),'42');
await page.locator('[data-save-template]').click();assert(await page.evaluate(()=>window.savedBg.background!==undefined));
await page.evaluate(()=>window.mountBg());await page.locator('.template-canvas canvas').waitFor();
assert(await page.evaluate(()=>document.querySelector('.template-canvas canvas').getContext('2d').getImageData(10,10,1,1).data[2]>220));
// A newer file must win even if an earlier file takes longer to decode.
await page.locator('[data-background]').setInputFiles({name:'slow.png',mimeType:'image/png',buffer:await picture('green')});
assert(await page.locator('[data-save-template]').isDisabled());
await page.locator('[data-background]').setInputFiles({name:'replacement.png',mimeType:'image/png',buffer:await picture('orange')});
await page.waitForFunction(()=>document.querySelector('[data-template-note]')?.textContent.includes('เปลี่ยนเป็น replacement.png'));
await page.waitForTimeout(450);
await page.waitForFunction(()=>{const c=document.querySelector('.template-canvas canvas');return c&&c.getContext('2d').getImageData(10,10,1,1).data[0]>220;});
await page.locator('[data-save-template]').click();assert.equal(await page.evaluate(()=>window.savedBg.fields.name.x),42);
// Unsupported inputs are explained beside the picker, without erasing the valid draft.
await page.locator('[data-background]').setInputFiles({name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from('bad')});
await page.waitForFunction(()=>document.querySelector('[data-template-note]')?.dataset.error==='true');assert(!await page.locator('[data-save-template]').isDisabled());
const signature = Buffer.from(await page.evaluate(()=>{
 const canvas=document.createElement('canvas');canvas.width=200;canvas.height=60;
 const context=canvas.getContext('2d');context.fillStyle='#0000ff';context.fillRect(30,12,140,36);
 return canvas.toDataURL('image/png').split(',')[1];
}),'base64');
await page.locator('[data-signature-upload]').setInputFiles({name:'signature.png',mimeType:'image/png',buffer:signature});
await page.locator('[data-signature-layout=width]').fill('20');
await page.locator('.template-canvas canvas').click({position:{x:300,y:350}});
await page.locator('[data-signature-layout=x]').fill('54');
await page.locator('[data-signature-layout=y]').fill('80');
await page.locator('[data-save-template]').click();
await page.waitForFunction(()=>window.savedBg.editor?.signature.width===20);
assert.equal(await page.evaluate(()=>window.savedBg.editor.signature.x),54);
assert(await page.evaluate(async()=>{
 const {certificateCanvas}=await import('/certificate-pdf.js');
 const {publishedTemplate}=await import('/supabase/functions/naklang3-entries/policy.js');
 const template=publishedTemplate(window.savedBg);
 if(template.editor||!template.signatureApplied)return false;
 const canvas=await certificateCanvas({name:'Test',schoolName:'Test',serial:'TEST',event:{sport:'football',level:'upper',type:'boys'},template});
 const pixels=canvas.getContext('2d');
 return pixels.getImageData(1285,1276,1,1).data[2]>220 && pixels.getImageData(1070,1276,1,1).data[0]>220;
}));
await page.evaluate(()=>window.mountBg());
assert.equal(await page.locator('[data-signature-layout=width]').inputValue(),'20');
await page.locator('[data-remove-signature]').click();
await page.locator('[data-save-template]').click();
assert(await page.evaluate(()=>!window.savedBg.editor));
const drawnNames = await page.evaluate(async()=>{
 const {certificateCanvas}=await import('/certificate-pdf.js');
 const fill=CanvasRenderingContext2D.prototype.fillText;
 const lines=[];
 CanvasRenderingContext2D.prototype.fillText=function(text,...args){lines.push(text);return fill.call(this,text,...args);};
 try {
  for(const [level,type] of [['kg','girls'],['lower','boys']]) {
   await certificateCanvas({name:'Test',schoolName:'Test',serial:'TEST',event:{sport:'football',level,type}});
  }
  return lines.filter(line=>line.startsWith('รายการ'));
 } finally {
  CanvasRenderingContext2D.prototype.fillText=fill;
 }
});
assert.deepEqual(drawnNames,['รายการฟุตบอล 5 คน รุ่นอนุบาล ประเภทหญิง','รายการฟุตบอล 7 คน รุ่นประถมศึกษาตอนต้น ประเภทชาย']);
const download=page.waitForEvent('download');
await page.evaluate(async()=>{
 const {downloadCertificate}=await import('/certificate-pdf.js');
 await downloadCertificate({name:'Test',schoolName:'Test',serial:'TEST',event:{sport:'football',level:'kg',type:'girls'}});
});
assert.equal((await download).suggestedFilename(),'TEST-Test.pdf');
await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
assert.deepEqual(errors,[]);await browser.close();console.log('PASS: replace existing background, preview pixels change, save/reload preserves new image and text positions, newer upload wins, save blocked during processing, invalid input feedback and mobile layout');
