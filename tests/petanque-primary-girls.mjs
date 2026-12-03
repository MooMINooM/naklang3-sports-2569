import assert from 'node:assert/strict';
import fs from 'node:fs';
import {competition_,numberedRoster_,check,FIELDS} from '../supabase/functions/naklang3-sports/rules.js';
import {ordered,scheduleText,levelName} from '../sports-data.js';
import {matchReport,scheduleCsv} from '../competition-report.js';
import {resultCards} from '../admin-results.js';
import {knockoutMarkup} from '../knockout.js';
const key='petanque:upper:girls',numbers={A1:'3',A2:'2',A3:'4',B1:'10',B2:'5',C1:'1',C2:'8',D1:'7',D2:'9',D3:'6'},teams={1:'ท่า',2:'ม่วง',3:'ซำ',4:'สวรรค์',5:'ไหม',6:'สวาท',7:'ศรี',8:'ภูพระ',9:'ด้วง',10:'เมือง'};
const sql=fs.readFileSync(new URL('../supabase/petanque-primary-girls.sql',import.meta.url),'utf8');
const rows=[...sql.matchAll(/\((\d+),NULL,NULL,(\d+),'([^']*)','([^']*)','([^']*)','([^']*)','([^']*)'\)/g)].map(([,n,durationMinutes,stage,group,home,away,field])=>({id:'PUG-'+n.padStart(2,'0'),day:null,start:'',durationMinutes:+durationMinutes,sport:'petanque',level:'upper',type:'girls',stage,group,home,away,field,homeScore:'',awayScore:'',published:true}));
assert.equal(rows.length,16);assert.equal(rows.reduce((n,m)=>n+m.durationMinutes,0),960);
const draw=numberedRoster_(rows,new Map([[key,{numbers}]]),teams,[],{}, {[key]:Object.values(numbers)});
let out=competition_(rows,draw,true);assert.equal(out.draws[0].slots.length,10);
assert.deepEqual(out.matches.slice(0,8).map(m=>[m.home,m.away]),[['ซำ','ม่วง'],['ซำ','สวรรค์'],['ม่วง','สวรรค์'],['เมือง','ไหม'],['ท่า','ภูพระ'],['ศรี','ด้วง'],['ศรี','สวาท'],['ด้วง','สวาท']]);
for(let i=0;i<8;i++){rows[i].homeScore=13;rows[i].awayScore=0;}
out=competition_(rows,draw,true);assert.deepEqual(out.matches.slice(8,12).map(m=>[m.home,m.away]),[['ซำ','ไหม'],['ม่วง','เมือง'],['ท่า','ด้วง'],['ภูพระ','ศรี']]);
for(let i=8;i<14;i++){rows[i].homeScore=13;rows[i].awayScore=0;}
out=competition_(rows,draw,true);assert.deepEqual([out.matches[15].home,out.matches[15].away],['ซำ','ท่า']);assert.deepEqual([out.matches[14].home,out.matches[14].away],['ม่วง','ภูพระ']);
assert.equal(check(rows[0],rows,FIELDS,{}),'');assert(check({...rows[0],day:1},rows,FIELDS,{}));assert(check({...rows[0],start:'11:00'},rows,FIELDS,{}));
const timed={...rows[0],day:1,start:'11:00'},settings={minDay1:'11:00',minOther:'08:30',end:'17:30'};
assert.equal(check(timed,[timed,...rows.slice(1)],FIELDS,settings),'');assert(check(timed,[timed,{...rows[1],day:1,start:'11:30'}],FIELDS,settings));
assert.equal(scheduleText(rows[0]),'รอกำหนดเวลา');assert.equal(ordered([rows[1],rows[0]])[0].id,'PUG-01');assert.equal(levelName('upper','petanque'),'ประถม');
for(const html of [matchReport(out.matches,FIELDS),resultCards(out.matches,{fields:FIELDS}),knockoutMarkup(out.matches,FIELDS)]){assert(html.includes('รอกำหนดเวลา'));assert(!/NaN|undefined|00:00|ชนะบาย/.test(html));}
assert(!scheduleCsv(out.matches,FIELDS).includes('NaN'));console.log('PASS: 10 teams, 16 unscheduled matches, all progression, null-safe reports, partial-time rejection and collision checks after scheduling');
