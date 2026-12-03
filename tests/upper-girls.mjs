import assert from 'node:assert/strict';
import fs from 'node:fs';
import {competition_,numberedRoster_,check,FIELDS} from '../supabase/functions/naklang3-sports/rules.js';
import {knockoutMarkup} from '../knockout.js';
const key='football:upper:girls',teams={1:'ท่าอุทัย',2:'โนนม่วง',3:'ซำขอนแก่น',4:'โนนสวรรค์',5:'โนนไหม',6:'โนนสวาท',7:'หนองกุงศรี',8:'ภูพระ',9:'หนองด้วง',10:'โนนเมือง'};
const joint={[key]:{members:['3','9'],name:'หนองด้วง + ซำขอนแก่น',coordinator:'9'}},numbers={A1:'9',A2:'2',A3:'5',B1:'8',B2:'7',C1:'3',C2:'4',D1:'6',D2:'1'};
const sql=fs.readFileSync(new URL('../supabase/football-upper-girls.sql',import.meta.url),'utf8');
const matches=[...sql.matchAll(/\((\d+),([1-4]),'(\d\d:\d\d)',(\d+),'([^']*)','([^']*)','([^']*)','([^']*)','([^']*)'\)/g)].map(([,n,day,start,durationMinutes,stage,group,home,away,field])=>({id:'FUG-'+n.padStart(2,'0'),sport:'football',level:'upper',type:'girls',day:Number(day),start,durationMinutes:Number(durationMinutes),stage,group,home,away,homeScore:'',awayScore:'',field,published:true}));
assert.equal(matches.length,14);assert.equal(matches.reduce((n,m)=>n+m.durationMinutes,0),460);
const draw=numberedRoster_(matches,new Map([[key,{numbers}]]),teams,[],joint,{[key]:Object.values(numbers)});
let out=competition_(matches,draw,true);assert.equal(out.draws[0].slots.length,9);assert.deepEqual(out.matches.slice(0,6).map(m=>[m.home,m.away]),[['โนนเมือง','โนนม่วง'],['โนนเมือง','โนนไหม'],['โนนม่วง','โนนไหม'],['ภูพระ','หนองกุงศรี'],['หนองด้วง + ซำขอนแก่น','โนนสวรรค์'],['โนนสวาท','ท่าอุทัย']]);
for(let i=0;i<6;i++){matches[i].homeScore=1;matches[i].awayScore=0;}
out=competition_(matches,draw,true);assert.deepEqual(out.matches.slice(6,10).map(m=>[m.home,m.away]),[['โนนเมือง','หนองกุงศรี'],['โนนม่วง','ภูพระ'],['หนองด้วง + ซำขอนแก่น','ท่าอุทัย'],['โนนสวรรค์','โนนสวาท']]);
for(let i=6;i<12;i++){matches[i].homeScore=1;matches[i].awayScore=0;}
out=competition_(matches,draw,true);assert.deepEqual([out.matches[13].home,out.matches[13].away],['โนนเมือง','หนองด้วง + ซำขอนแก่น']);assert.deepEqual([out.matches[12].home,out.matches[12].away],['โนนม่วง','โนนสวรรค์']);assert(!knockoutMarkup(out.matches,[]).includes('ชนะบาย'));
console.log('PASS: upper girls supplied draw, joint schools, 9 teams / 14 matches, all advancement and no phantom bye');

const settings={minDay1:'11:15',minOther:'08:00',end:'17:00',endDay4:'16:00',strictDay4:true,eventDayWindows:{[key]:{'1':{start:'11:00',end:'17:30'},'3':{start:'08:30',end:'15:00'},'4':{start:'08:30',end:'17:30'}}}};
const sample={...matches[0],day:1,start:'17:00',durationMinutes:30};
assert.equal(check(sample,[],FIELDS,settings),'');assert(check({...sample,type:'boys'},[],FIELDS,settings));assert(check({...sample,start:'17:05'},[],FIELDS,settings));assert.equal(check({...sample,day:4,start:'17:00'},[],FIELDS,settings),'');assert(check({...sample,day:3,start:'14:35'},[],FIELDS,settings));
