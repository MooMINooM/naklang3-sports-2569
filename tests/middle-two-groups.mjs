import assert from 'node:assert/strict';
import {competition_,check,FIELDS} from '../supabase/functions/naklang3-sports/rules.js';
import {knockoutMarkup} from '../knockout.js';
for(const sport of ['football','volleyball','takraw','petanque'])for(const type of ['boys','girls']){
 const key=[sport,'middle',type].join(':'),prefix=sport.slice(0,1).toUpperCase()+'M'+type.slice(0,1).toUpperCase();
 const base={sport,level:'middle',type,day:null,start:'',duration:60,published:true,homeScore:'',awayScore:'',field:FIELDS.find(f=>f.sport===sport&&(!f.type||f.type===type)).id};
 const rows=[['group','A','ทีม 1','ทีม 2'],['group','B','ทีม 3','ทีม 4'],['semi','','อันดับ 1 สาย A','อันดับ 2 สาย B'],['semi','','อันดับ 1 สาย B','อันดับ 2 สาย A'],['third','','แพ้ '+prefix+'-03','แพ้ '+prefix+'-04'],['final','','ชนะ '+prefix+'-03','ชนะ '+prefix+'-04']].map(([stage,group,home,away],i)=>({...base,id:prefix+'-0'+(i+1),stage,group,home,away}));
 const roster=new Map([[key,{'1':'School 1','2':'School 2','3':'School 3','4':'School 4',numbers:{'1':'1','2':'2','3':'3','4':'4'}}]]);
 assert.equal(check(rows[0],rows,FIELDS,{}),'');
 rows[0].homeScore=2;rows[0].awayScore=0;rows[1].homeScore=0;rows[1].awayScore=2;
 let games=competition_(rows,roster,true).matches;
 assert.deepEqual(games.slice(2,4).map(m=>[m.home,m.away]),[['School 1','School 3'],['School 4','School 2']]);
 rows[2].homeScore=2;rows[2].awayScore=0;rows[3].homeScore=0;rows[3].awayScore=2;
 games=competition_(rows,roster,true).matches;
 assert.deepEqual(games.slice(4).map(m=>[m.home,m.away]),[['School 3','School 4'],['School 1','School 2']]);
 const html=knockoutMarkup(games,FIELDS);
 assert.ok(html.includes('อันดับ 1 สาย A พบอันดับ 2 สาย B'));
 assert.ok(!html.includes('รองแชมป์สายผลงานดีที่สุดเข้ารอบ'));
 rows[0].homeScore='';rows[0].awayScore='';
 assert.equal(competition_(rows,roster,true).matches[2].ready,false);
}
console.log('Middle two-group qualification and medal paths passed for all 8 events');
