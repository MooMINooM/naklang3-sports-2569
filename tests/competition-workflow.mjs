import assert from 'node:assert/strict';
import {matchReport,scheduleCsv,pageWindow} from '../competition-report.js';
import {organizerOverview} from '../admin-overview.js';
import {competition_, scoreMatch_, tieResult_} from '../supabase/functions/naklang3-sports/rules.js';
const base={id:'F-1',sport:'football',level:'upper',type:'boys',stage:'group',group:'A',field:'F1',day:1,start:'11:15',home:'โรงเรียนหนึ่ง',away:'โรงเรียนสอง',homeScore:'',awayScore:'',published:true,ready:true};
const fields=[{id:'F1',name:'สนามหลัก'}];
const matches=[base,{...base,id:'V-1',sport:'volleyball',homeScore:2,awayScore:0,scoreSets:[[25,18],[25,20]],winnerSide:'home'}, {...base,id:'F-2',stage:'final',day:4,ready:false,home:'รอทีม'}];
const data={matches,fields,schools:['โรงเรียนหนึ่ง','โรงเรียนสอง'],teamNumbers:{1:'โรงเรียนหนึ่ง',2:'โรงเรียนสอง'},qualifiers:[]};
const before=JSON.stringify(data);
const html=matchReport(matches,fields,{admin:true});
assert.equal((html.match(/<article /g)||[]).length,3);
assert(html.includes('11:56'));assert(html.includes('12:15'));
assert(html.includes('เซต 2: 25–20'));assert(html.includes('data-score="F-1"'));assert(!html.includes('data-score="F-2"'));
assert(!matchReport(matches,fields).includes('data-score'));
assert(matchReport([{...base,home:'<svg onload=alert(1)>'}],fields).includes('&lt;svg'));
const goalless={...base,homeScore:0,awayScore:0};
assert.equal(tieResult_(goalless),'');
assert.match(matchReport([goalless],fields), />0–0<\/span>/);
for (const [side,score] of [['home','P 0–0'],['away','0–0 P']]) {
  const match={...goalless,tieWinner:side};
  match.tieWinner=tieResult_(match);
  const [published]=competition_([match],new Map(),false).matches;
  assert.equal(published.winnerSide,side);
  assert(matchReport([published],fields).includes(score+'</span>'));
  assert(matchReport([published],fields).includes('ชนะจุดโทษ'));
}
assert.throws(()=>tieResult_({...goalless,stage:'final'}),/ยิงจุดโทษ/);
assert.equal(tieResult_({...goalless,stage:'final',tieWinner:'away'}),'away');
assert.equal(tieResult_({...goalless,homeScore:1,awayScore:1,tieWinner:'away'}),'');
assert(matchReport([{...goalless,homeScore:1,awayScore:1,winnerSide:'away',stage:'final'}],fields).includes('ชนะในการตัดสิน'));
for (const [homeScore,awayScore] of [[2,0],[2,1],[0,2],[1,2]]) {
  const match={...base,sport:'volleyball',homeScore,awayScore};
  scoreMatch_(match,{scoreSets:[]},base);
  assert.deepEqual([match.homeScore,match.awayScore,match.scoreSets],[homeScore,awayScore,[]]);
  assert(matchReport([match],fields).includes(homeScore+'–'+awayScore+'<small>เซต</small>'));
  assert(!matchReport([match],fields).includes('แต้มรายเซต'));
}
assert.throws(()=>scoreMatch_({...base,sport:'volleyball',homeScore:1,awayScore:1},{scoreSets:[]},base),/2–0 หรือ 2–1/);
const csv=scheduleCsv([{...base,home:'=HYPERLINK("https://x")',away:'ชื่อ,มีจุลภาค',homeScore:0,awayScore:0}],fields);
assert(csv.startsWith('\ufeff'));assert(csv.includes("\"'=HYPERLINK(\"\"https://x\"\")\""));assert(csv.includes('"ชื่อ,มีจุลภาค"'));assert(csv.includes('"0","0","จบการแข่งขัน"'));
const p=pageWindow(Array.from({length:21},(_,i)=>i),99);assert.equal(p.page,3);assert.equal(p.items.length,1);assert.equal(pageWindow([],0).pages,1);
const dashboard=organizerOverview(data);assert(dashboard.includes('data-open-view="schedule"'));assert(dashboard.includes('1 / 3'));assert.equal((dashboard.match(/data-overview-score=/g)||[]).length,1);assert(!dashboard.includes('data-overview-score="F-2"'));
assert.equal(JSON.stringify(data),before);
console.log('PASS: compact reports, sport duration, set details, waiting locks, print/export data, CSV escaping, pagination and organizer overview without data mutation');
