import assert from 'node:assert/strict';
import {competition_,numberedRoster_} from '../supabase/functions/naklang3-sports/rules.js';
import {knockoutMarkup} from '../knockout.js';
const key='football:kg:girls',teams={1:'ท่าอุทัย',2:'โนนม่วง',3:'ซำขอนแก่น',4:'โนนสวรรค์',5:'โนนไหม',6:'โนนสวาท',7:'หนองกุงศรี',8:'ภูพระ',9:'หนองด้วง',10:'โนนเมือง'};
const joint={[key]:{members:['3','9'],name:'ซำขอนแก่น + หนองด้วง',coordinator:'9'}};
const numbers={A2:'9',A3:'2',B2:'5',C1:'3',C2:'8',D1:'4',D2:'7'};
const slot=s=>'สาย '+s[0]+' · ทีม '+s[1];
const specs=[['group','A',slot('A2'),slot('A3')],['group','C',slot('C1'),slot('C2')],['group','D',slot('D1'),slot('D2')],['quarter','','อันดับ 2 สาย A',slot('B2')],['quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D'],['quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D'],['semi','','อันดับ 1 สาย A','ชนะ FKG-04'],['semi','','ชนะ FKG-05','ชนะ FKG-06'],['third','','แพ้ FKG-07','แพ้ FKG-08'],['final','','ชนะ FKG-07','ชนะ FKG-08']];
const matches=specs.map(([stage,group,home,away],i)=>({id:'FKG-'+String(i+1).padStart(2,'0'),sport:'football',level:'kg',type:'girls',stage,group,home,away,homeScore:'',awayScore:'',field:'F1',day:2,start:'08:30',published:true}));
const draw=numberedRoster_(matches,new Map([[key,{numbers}]]),teams,[],joint,{[key]:Object.values(numbers)});
let out=competition_(matches,draw,true);assert.equal(out.draws[0].slots.length,7);assert.equal(out.matches[0].home,'โนนเมือง');assert.equal(out.matches[0].away,'โนนม่วง');assert.equal(out.matches[1].home,'ซำขอนแก่น + หนองด้วง');assert.equal(out.matches[3].away,'โนนไหม');assert(!out.matches[3].ready);
for(let i=0;i<3;i++){matches[i].homeScore=1;matches[i].awayScore=0;}
out=competition_(matches,draw,true);assert.deepEqual(out.matches.slice(3,6).map(m=>[m.home,m.away]),[['โนนม่วง','โนนไหม'],['ซำขอนแก่น + หนองด้วง','หนองกุงศรี'],['ภูพระ','โนนสวรรค์']]);assert.equal(out.matches[6].home,'โนนเมือง');
for(let i=3;i<8;i++){matches[i].homeScore=0;matches[i].awayScore=1;}
out=competition_(matches,draw,true);assert.deepEqual([out.matches[9].home,out.matches[9].away],['โนนไหม','โนนสวรรค์']);assert.deepEqual([out.matches[8].home,out.matches[8].away],['โนนเมือง','หนองกุงศรี']);
const html=knockoutMarkup(out.matches,[],{admin:true});assert(html.includes('โนนเมือง</strong><span class="knockout-score">ชนะบาย'));assert(!html.includes('อันดับ 1 สาย C</strong><span class="knockout-score">ชนะบาย'));assert.equal((html.match(/data-score=/g)||[]).length,7);assert.equal(matches.length,10);
console.log('PASS: girls seven teams, sparse slots A2/A3/B2, joint school, A1/B1 byes, real 10 fixtures, all advancement and shared bracket');
