import './button-choices.js?v=20261207-buttons';
import {mountSchoolRoster} from './school-roster.js?v=20261225-certificate-event-names';
import {entriesRequest} from './entries-api.js?v=20261130-registration';
const app=mountSchoolRoster(document.getElementById('school-entries')),login=document.getElementById('school-login-form'),message=document.getElementById('school-login-status');let credential='',view='registrations';
function schoolGreeting(name){
 const school=name?.trim();
 return 'สวัสดี '+(school ? (school.startsWith('โรงเรียน') ? school : 'โรงเรียน'+school) : 'ผู้จัดการแข่งขัน');
}
async function enter(key){message.textContent='กำลังตรวจรหัส…';try{const data=await entriesRequest('read',{key});credential=key;document.getElementById('school-session-name').textContent=schoolGreeting(data.schoolName);document.getElementById('school-login').hidden=true;document.getElementById('school-workspace').hidden=false;await app.open(view,credential);message.textContent='';}catch(e){message.textContent=e.message;}}
login.addEventListener('submit',async e=>{e.preventDefault();const button=login.querySelector('button');button.disabled=true;try{await enter(login.elements.key.value);if(credential)login.reset();}finally{button.disabled=false;}});
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));document.getElementById('school-entries').scrollTop=0;app.open(view,credential);}));
document.getElementById('school-logout').addEventListener('click',()=>{app.reset();credential='';document.getElementById('school-workspace').hidden=true;document.getElementById('school-login').hidden=false;login.elements.key.focus();});
