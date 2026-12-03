import assert from 'node:assert/strict';
import fs from 'node:fs';
import {competition_,numberedRoster_} from '../supabase/functions/naklang3-sports/rules.js';
import {knockoutMarkup} from '../knockout.js';
const key='football:lower:girls',teams={1:'ท่าอุทัย',2:'โนนม่วง',3:'ซำขอนแก่น',4:'โนนสวรรค์',5:'โนนไหม',6:'โนนสวาท',7:'หนองกุงศรี',8:'ภูพระ',9:'หนองด้วง',10:'โนนเมือง'};
const numbers={A1:'5',A2:'4',A3:'8',B1:'1',B2:'2',C1:'7',C2:'6',D1:'10',D2:'3'};
const sql=fs.readFileSync(new URL('../supabase/football-lower-girls.sql',import.meta.url),'utf8');
const matches=[...sql.matchAll(/\((\d+),([23]),'(\d\d:\d\d)',(\d+),'([^']*)','([^']*)','([^']*)','([^']*)'\)/g)].map(([,n,day,start,durationMinutes,stage,group,home,away])=>({id:'FLG-'+n.padStart(2,'0'),sport:'football',level:'lower',type:'girls',day:Number(day),start,durationMinutes:Number(durationMinutes),stage,group,home,away,homeScore:'',awayScore:'',field:'F3',published:true}));
assert.equal(matches.length,14);assert.equal(matches.reduce((a,m)=>a+m.durationMinutes,0),460);
const roster=tieOrder=>numberedRoster_(matches,new Map([[key,{numbers,tieOrder}]]),teams,[],{[key]:null},{[key]:Object.values(numbers)});
let out=competition_(matches,roster(),true);assert.equal(out.draws[0].slots.length,9);assert.deepEqual(out.matches.slice(0,6).map(m=>[m.home,m.away]),[['โนนไหม','โนนสวรรค์'],['โนนไหม','ภูพระ'],['โนนสวรรค์','ภูพระ'],['ท่าอุทัย','โนนม่วง'],['หนองกุงศรี','โนนสวาท'],['โนนเมือง','ซำขอนแก่น']]);
for(let i=0;i<6;i++){matches[i].homeScore=1;matches[i].awayScore=0;}
out=competition_(matches,roster(),true);assert.deepEqual(out.matches.slice(6,10).map(m=>[m.home,m.away]),[['โนนไหม','โนนม่วง'],['โนนสวรรค์','ท่าอุทัย'],['หนองกุงศรี','ซำขอนแก่น'],['โนนสวาท','โนนเมือง']]);
for(let i=6;i<12;i++){matches[i].homeScore=1;matches[i].awayScore=0;}
out=competition_(matches,roster(),true);assert.deepEqual([out.matches[13].home,out.matches[13].away],['โนนไหม','หนองกุงศรี']);assert.deepEqual([out.matches[12].home,out.matches[12].away],['โนนสวรรค์','โนนสวาท']);
const html=knockoutMarkup(out.matches,[],{admin:true});assert(!html.includes('ชนะบาย'));assert.equal((html.match(/data-score=/g)||[]).length,8);
matches[2].homeScore=0;matches[2].awayScore=0;out=competition_(matches,roster(),true);assert(out.matches[6].ready);assert(!out.matches[7].ready);
out=competition_(matches,roster('A3,A2'),true);assert.equal(out.matches[7].home,'ภูพระ');
console.log('PASS: supplied nine-team draw, 14 fixtures/460 minutes, 4 quarterfinals with no byes, advancement and second/third group tie handling');
