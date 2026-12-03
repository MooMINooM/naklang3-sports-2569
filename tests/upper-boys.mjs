import assert from 'node:assert/strict';
import fs from 'node:fs';
import {competition_,numberedRoster_} from '../supabase/functions/naklang3-sports/rules.js';
import {knockoutMarkup} from '../knockout.js';
const key='football:upper:boys',teams={1:'ท่าอุทัย',2:'โนนม่วง',3:'ซำขอนแก่น',4:'โนนสวรรค์',5:'โนนไหม',6:'โนนสวาท',7:'หนองกุงศรี',8:'ภูพระ',9:'หนองด้วง',10:'โนนเมือง'};
const joint={[key]:{members:['3','9'],name:'หนองด้วง + ซำขอนแก่น',coordinator:'9'}},numbers={A1:'6',A2:'2',A3:'4',B1:'7',B2:'8',C1:'3',C2:'9',D1:'5',D2:'1'};
const sql=fs.readFileSync(new URL('../supabase/football-upper-boys.sql',import.meta.url),'utf8');
const matches=[...sql.matchAll(/\((\d+),([1-4]),'(\d\d:\d\d)',(\d+),'([^']*)','([^']*)','([^']*)','([^']*)','([^']*)'\)/g)].map(([,n,day,start,durationMinutes,stage,group,home,away,field])=>({id:'FUB-'+n.padStart(2,'0'),sport:'football',level:'upper',type:'boys',day:Number(day),start,durationMinutes:Number(durationMinutes),stage,group,home,away,homeScore:'',awayScore:'',field,published:true}));
assert.equal(matches.length,14);assert.equal(matches.reduce((n,m)=>n+m.durationMinutes,0),460);
const draw=numberedRoster_(matches,new Map([[key,{numbers}]]),teams,[],joint,{[key]:Object.values(numbers)});
let out=competition_(matches,draw,true);assert.equal(out.draws[0].slots.length,9);assert.deepEqual(out.matches.slice(0,6).map(m=>[m.home,m.away]),[['โนนสวาท','โนนม่วง'],['โนนสวาท','โนนสวรรค์'],['โนนม่วง','โนนสวรรค์'],['หนองกุงศรี','ภูพระ'],['หนองด้วง + ซำขอนแก่น','โนนเมือง'],['โนนไหม','ท่าอุทัย']]);
for(let i=0;i<6;i++){matches[i].homeScore=1;matches[i].awayScore=0;}
out=competition_(matches,draw,true);assert.deepEqual(out.matches.slice(6,10).map(m=>[m.home,m.away]),[['โนนสวาท','ภูพระ'],['โนนม่วง','หนองกุงศรี'],['หนองด้วง + ซำขอนแก่น','ท่าอุทัย'],['โนนเมือง','โนนไหม']]);
for(let i=6;i<12;i++){matches[i].homeScore=1;matches[i].awayScore=0;}
out=competition_(matches,draw,true);assert.deepEqual([out.matches[13].home,out.matches[13].away],['โนนสวาท','หนองด้วง + ซำขอนแก่น']);assert.deepEqual([out.matches[12].home,out.matches[12].away],['โนนม่วง','โนนเมือง']);assert(!knockoutMarkup(out.matches,[]).includes('ชนะบาย'));
console.log('PASS: upper boys supplied draw, joint schools, 9 teams / 14 matches, all advancement and no phantom bye');
