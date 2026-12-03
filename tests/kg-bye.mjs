import assert from 'node:assert/strict';
import {competition_,numberedRoster_,checkDependencies_} from '../supabase/functions/naklang3-sports/rules.js';
import {knockoutMarkup} from '../knockout.js';
const schools={1:'โนนม่วง',2:'โนนสวรรค์',3:'ภูพระ',4:'หนองกุงศรี',5:'โนนเมือง',6:'โนนสวาท',7:'โนนไหม'};
const key='football:kg:boys',numbers={A1:'1',A2:'2',B1:'3',B2:'4',C1:'5',C2:'6',D1:'7'};
const slot=s=>'สาย '+s[0]+' · ทีม '+s[1];
const specs=[['group','A',slot('A1'),slot('A2')],['group','B',slot('B1'),slot('B2')],['group','C',slot('C1'),slot('C2')],['quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B'],['quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B'],['quarter','','อันดับ 2 สาย C',slot('D1')],['semi','','ชนะ FKB-04','ชนะ FKB-05'],['semi','','อันดับ 1 สาย C','ชนะ FKB-06'],['third','','แพ้ FKB-07','แพ้ FKB-08'],['final','','ชนะ FKB-07','ชนะ FKB-08']];
const matches=specs.map(([stage,group,home,away],i)=>({id:'FKB-'+String(i+1).padStart(2,'0'),sport:'football',level:'kg',type:'boys',stage,group,home,away,homeScore:'',awayScore:'',day:3,start:'08:30',field:'F1',published:true}));
const roster=()=>numberedRoster_(matches,new Map([[key,{numbers}]]),schools);
let out=competition_(matches,roster(),true);assert.equal(out.draws[0].slots.length,7);assert.equal(out.qualifiers.length,0);assert.equal(out.matches[5].away,'โนนไหม');assert(!out.matches[3].ready);assert(!out.matches[7].ready);
for(let i=0;i<3;i++){matches[i].homeScore=1;matches[i].awayScore=0;}
out=competition_(matches,roster(),true);assert.deepEqual(out.matches.slice(3,6).map(m=>[m.home,m.away]),[['โนนม่วง','หนองกุงศรี'],['โนนสวรรค์','ภูพระ'],['โนนสวาท','โนนไหม']]);assert.equal(out.matches[7].home,'โนนเมือง');
for(let i=3;i<8;i++){matches[i].homeScore=0;matches[i].awayScore=0;matches[i].tieWinner='away';}
out=competition_([...matches].reverse(),roster(),true);const byId=new Map(out.matches.map(m=>[m.id,m]));assert.equal(byId.get('FKB-10').home,'ภูพระ');assert.equal(byId.get('FKB-10').away,'โนนไหม');assert.equal(byId.get('FKB-09').home,'หนองกุงศรี');assert.equal(byId.get('FKB-09').away,'โนนเมือง');
const html=knockoutMarkup(out.matches,[],{admin:true});assert(html.includes('รอบ 8 ทีม'));assert(html.includes('ชนะบาย'));assert(!html.includes('ไม่มี D2'));assert(!html.includes('7 ทีม ·'));assert(html.includes('โนนเมือง</strong><span class="knockout-score">ชนะบาย'));assert.equal((html.match(/data-score=/g)||[]).length,7);
const tied=structuredClone(matches);tied[0].homeScore=0;tied[0].awayScore=0;assert.equal(competition_(tied,roster(),true).matches[3].ready,false);
const ordered=new Map([[key,{numbers,tieOrder:'A2,A1,B1,B2,C1,C2,D1'}]]);const draw=numberedRoster_(matches,ordered,schools);assert.equal(competition_(tied,draw,true).matches[3].home,'โนนสวรรค์');
const scored=structuredClone(matches);scored[9].homeScore=1;scored[9].awayScore=0;assert.throws(()=>checkDependencies_(scored,[...tied.slice(0,9),scored[9]],roster(),roster()));
console.log('PASS: 7 teams, no phantom bye matches, rank ties, quarter-to-final winners/losers, shuffled input, downstream score protection, viewer/admin bracket');
