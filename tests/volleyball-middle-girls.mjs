import assert from 'node:assert/strict';
import fs from 'node:fs';
import {competition_,numberedRoster_} from '../supabase/functions/naklang3-sports/rules.js';
import {knockoutMarkup} from '../knockout.js';
const key='volleyball:middle:girls',teams={2:'โนนม่วง',7:'หนองกุงศรี',8:'ภูพระ',10:'โนนเมือง'},selected=['2','7','8','10'],numbers={'1':'10','2':'7','3':'8','4':'2'};
const sql=fs.readFileSync(new URL('../supabase/volleyball-middle-girls.sql',import.meta.url),'utf8');
const games=[...sql.matchAll(/\((\d+),NULL,NULL,(\d+),'([^']*)','([^']*)','([^']*)','([^']*)','([^']*)'\)/g)].map(([,n,durationMinutes,stage,group,home,away,field])=>({id:'VMG-'+n.padStart(2,'0'),sport:'volleyball',level:'middle',type:'girls',day:null,start:'',durationMinutes:Number(durationMinutes),stage:stage==='round_robin'?'league':stage,group,home,away,homeScore:'',awayScore:'',field,published:true}));
assert.equal(games.length,8);assert.equal(games.filter(m=>m.stage==='league').length,6);assert.equal(games.reduce((a,m)=>a+m.durationMinutes,0),480);
const roster=tieOrder=>numberedRoster_(games,new Map([[key,{numbers,tieOrder}]]),teams,selected,{[key]:null},{[key]:Object.values(numbers)});
let out=competition_(games,roster(),true);assert.deepEqual(Object.values(out.draws[0].teams),['โนนเมือง','หนองกุงศรี','ภูพระ','โนนม่วง']);assert(!out.matches[6].ready);assert(!out.matches[7].ready);
for(let i=0;i<6;i++){games[i].homeScore=2;games[i].awayScore=0;}
out=competition_(games,roster(),true);assert.deepEqual([out.matches[6].home,out.matches[6].away],['ภูพระ','โนนม่วง']);assert.deepEqual([out.matches[7].home,out.matches[7].away],['โนนเมือง','หนองกุงศรี']);assert(out.matches[7].ready);
for(let i=0;i<6;i++)games[i].homeScore=games[i].awayScore=0;
out=competition_(games,roster(),true);assert(!out.matches[6].ready&&!out.matches[7].ready);
out=competition_(games,roster('4,3,2,1'),true);assert.deepEqual([out.matches[7].home,out.matches[7].away],['โนนม่วง','ภูพระ']);assert.deepEqual([out.matches[6].home,out.matches[6].away],['หนองกุงศรี','โนนเมือง']);
const html=knockoutMarkup(out.matches,[],{admin:true});assert(html.includes('ชิงชนะเลิศ'));assert(html.includes('ชิงอันดับ 3'));assert(!html.includes('แชมป์สาย A'));assert(!html.includes('รอบรองชนะเลิศ · 4 ทีม'));assert(!html.includes('ชนะบาย'));assert.equal((html.match(/data-score=/g)||[]).length,2);
console.log('PASS: requested four-school order, six round-robin games, 1-2 final and 3-4 playoff, tied standings/manual order and viewer/admin medals without semifinals');
