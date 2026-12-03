import assert from 'node:assert/strict';
import fs from 'node:fs';
import {competition_,numberedRoster_,check,FIELDS} from '../supabase/functions/naklang3-sports/rules.js';
import {ordered,scheduleText,levelName} from '../sports-data.js';
import {matchReport,scheduleCsv} from '../competition-report.js';
import {resultCards} from '../admin-results.js';
import {knockoutMarkup} from '../knockout.js';
const key='volleyball:upper:girls',numbers={A1:'2',A2:'3',A3:'8',B1:'7',B2:'9',C1:'5',C2:'1',D1:'6',D2:'4'},teams={1:'ท่า',2:'ม่วง',3:'ร่วม',4:'สวรรค์',5:'ไหม',6:'สวาท',7:'ศรี',8:'ภูพระ',9:'เมือง'};
const sql=fs.readFileSync(new URL('../supabase/volleyball-primary-girls.sql',import.meta.url),'utf8');
const rows=[...sql.matchAll(/\((\d+),NULL,NULL,(\d+),'([^']*)','([^']*)','([^']*)','([^']*)','([^']*)'\)/g)].map(([,n,durationMinutes,stage,group,home,away,field])=>({id:'VUG-'+n.padStart(2,'0'),day:null,start:'',durationMinutes:+durationMinutes,sport:'volleyball',level:'upper',type:'girls',stage,group,home,away,field,homeScore:'',awayScore:'',published:true}));
assert.equal(rows.length,14);assert.equal(rows.reduce((n,m)=>n+m.durationMinutes,0),840);
const draw=numberedRoster_(rows,new Map([[key,{numbers}]]),teams,[],{}, {[key]:Object.values(numbers)});
let out=competition_(rows,draw,true);assert.equal(out.draws[0].slots.length,9);
assert.deepEqual(out.matches.slice(0,6).map(m=>[m.home,m.away]),[['ม่วง','ร่วม'],['ม่วง','ภูพระ'],['ร่วม','ภูพระ'],['ศรี','เมือง'],['ไหม','ท่า'],['สวาท','สวรรค์']]);
for(let i=0;i<6;i++){rows[i].homeScore=2;rows[i].awayScore=0;rows[i].scoreSets=[[25,10],[25,20]];}
out=competition_(rows,draw,true);assert.deepEqual(out.matches.slice(6,10).map(m=>[m.home,m.away]),[['ม่วง','เมือง'],['ร่วม','ศรี'],['ไหม','สวรรค์'],['ท่า','สวาท']]);
for(let i=6;i<12;i++){rows[i].homeScore=2;rows[i].awayScore=0;}
out=competition_(rows,draw,true);assert.deepEqual([out.matches[13].home,out.matches[13].away],['ม่วง','ไหม']);assert.deepEqual([out.matches[12].home,out.matches[12].away],['ร่วม','ท่า']);
assert.equal(check(rows[0],rows,FIELDS,{}),'');assert(check({...rows[0],day:1},rows,FIELDS,{}));assert(check({...rows[0],start:'11:00'},rows,FIELDS,{}));
const timed={...rows[0],day:1,start:'11:00'},settings={minDay1:'11:00',minOther:'08:30',end:'17:30'};
assert.equal(check(timed,[timed,...rows.slice(1)],FIELDS,settings),'');assert(check(timed,[timed,{...rows[1],day:1,start:'11:30'}],FIELDS,settings));
assert.equal(scheduleText(rows[0]),'รอกำหนดเวลา');assert.equal(ordered([rows[1],rows[0]])[0].id,'VUG-01');assert.equal(levelName('upper','volleyball'),'ประถม');
for(const html of [matchReport(out.matches,FIELDS),resultCards(out.matches,{fields:FIELDS}),knockoutMarkup(out.matches,FIELDS)]){assert(html.includes('รอกำหนดเวลา'));assert(!/NaN|undefined|00:00|ชนะบาย/.test(html));}
assert(!scheduleCsv(out.matches,FIELDS).includes('NaN'));console.log('PASS: 9 teams, 14 unscheduled matches, all progression, null-safe reports, partial-time rejection and collision checks after scheduling');
