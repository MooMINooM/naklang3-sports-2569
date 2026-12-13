import './button-choices.js?v=20261207-buttons';
import {mountSchoolRoster} from './school-roster.js?v=20261214-school-workspace';
import {entriesRequest} from './entries-api.js?v=20261130-registration';
const app=mountSchoolRoster(document.getElementById('school-entries')),login=document.getElementById('school-login-form'),message=document.getElementById('school-login-status');let credential='',view='registrations';
function schoolGreeting(name){
 const school=name?.trim();
 return 'สวัสดี '+(school ? (school.startsWith('โรงเรียน') ? school : 'โรงเรียน'+school) : 'ผู้จัดการแข่งขัน');
}
async function enter(key){message.textContent='กำลังตรวจรหัส…';try{const data=await entriesRequest('read',{key});credential=key;document.getElementById('school-session-name').textContent=schoolGreeting(data.schoolName);document.getElementById('school-login').hidden=true;document.getElementById('school-workspace').hidden=false;measureSchoolChrome();await app.open(view,credential);message.textContent='';}catch(e){message.textContent=e.message;}}
login.addEventListener('submit',async e=>{e.preventDefault();const button=login.querySelector('button');button.disabled=true;try{await enter(login.elements.key.value);if(credential)login.reset();}finally{button.disabled=false;}});
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));app.open(view,credential);}));
document.getElementById('school-logout').addEventListener('click',()=>{app.reset();credential='';document.getElementById('school-workspace').hidden=true;document.getElementById('school-login').hidden=false;login.elements.key.focus();});


const schoolChrome = [
 [document.querySelector('.sports-portal > .top'), '--school-site-header'],
 [document.querySelector('#school-workspace .school-session'), '--school-session-header'],
 [document.querySelector('#school-workspace .school-entry-tabs'), '--school-menu-height'],
];
function measureSchoolChrome(){
 for (const [element, property] of schoolChrome) {
  if (element) document.documentElement.style.setProperty(property, Math.ceil(element.getBoundingClientRect().height) + 'px');
 }
}
measureSchoolChrome();
if (typeof ResizeObserver === 'function') {
 const schoolChromeObserver = new ResizeObserver(measureSchoolChrome);
 for (const [element] of schoolChrome) if (element) schoolChromeObserver.observe(element);
} else {
 window.addEventListener('resize', measureSchoolChrome);
}
