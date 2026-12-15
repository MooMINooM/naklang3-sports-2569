import {certificateIssuer,certificateTournament} from './certificate-wording.js';
import {sportTeamNumbers} from '../naklang3-sports/team-numbering.js';
import {competition_,numberedRoster_} from '../naklang3-sports/rules.js';
export const defaults={registrationOpen:true,tournament:certificateTournament,issuer:certificateIssuer,issueDate:'',signer:'',position:''};
export function initialize(value={}) {return {registrations:[],certificates:[],access:{},...value,settings:{...defaults,...value.settings}};}
export const eventKey=e=>[e.sport,e.level,e.type,e.discipline,e.variant].filter(Boolean).join(':');
const athleticsDistances = {
  kg: {sprint: [50], relay: [20]},
  lower: {sprint: [100], relay: [100]},
  upper: {sprint: [100], relay: [100]},
  middle: {sprint: [100, 200], relay: [100, 200]},
};
export const athleticsEvents = Object.entries(athleticsDistances).flatMap(([level, races]) =>
  Object.entries(races).flatMap(([discipline, distances]) =>
    distances.flatMap((distance, index) => ['boys', 'girls'].map(type => {
      const variant = index ? String(distance) : undefined;
      return {
        id: ['ATH', level, discipline, type, variant].filter(Boolean).join('-'),
        sport: 'athletics', level, discipline, type, variant,
        disciplineLabel: discipline === 'relay' ? 'วิ่งผลัด 4×' + distance + ' เมตร' : 'วิ่งทางตรง ' + distance + ' เมตร',
      };
    }))
  )
);
export const nameKey=(first,last)=>(first+' '+last).normalize('NFC').replace(/\s+/g,'').toLocaleLowerCase('th');
export function schools(config) {return Object.entries(config.teamNumbers||{}).filter(([,name])=>name).map(([number,name])=>({number,name}));}
export function eligible(snapshot,school,event) {
  if(!event||!snapshot.config.teamNumbers?.[school])return false;
  if(event.level==='middle'&&!(snapshot.config.middleSchoolNumbers||[]).includes(school))return false;
  const selected=snapshot.config.scheduleTeams?.[eventKey(event)];
  return !selected||sportTeamNumbers(snapshot.config.teamNumbers,eventKey(event),snapshot.config.jointTeams,event.level==='middle'?snapshot.config.middleSchoolNumbers:undefined).some(e=>selected.includes(e.number)&&e.sourceNumbers.includes(school));
}
export function teamName(snapshot,school,event) {
  return sportTeamNumbers(snapshot.config.teamNumbers,eventKey(event),snapshot.config.jointTeams,event.level==='middle'?snapshot.config.middleSchoolNumbers:undefined).find(t=>t.sourceNumbers.includes(school))?.school||snapshot.config.teamNumbers[school];
}
export function clean(value,max,required=false){const text=String(value??'').normalize('NFC').trim().replace(/\s+/g,' ');if(text.length>max||/[\u0000-\u001f<>]/.test(text)||required&&!text)throw Error('กรอกข้อมูลให้ครบและไม่เกินความยาวที่กำหนด');return text;}
export function validateRegistration(input,snapshot,school){
 const event=snapshot.events.find(e=>e.id===input.eventId);
 if(!event||!eligible(snapshot,school,event))throw Error('โรงเรียนนี้ไม่มีสิทธิ์ลงทะเบียนในรายการที่เลือก');
 const prefix=clean(input.prefix,20,true),first=clean(input.first,60,true),last=clean(input.last,80,true);
 if(!['เด็กชาย','เด็กหญิง','นาย','นางสาว'].includes(prefix))throw Error('เลือกคำนำหน้าชื่อ');
 if(event.type==='boys'&&!['เด็กชาย','นาย'].includes(prefix)||event.type==='girls'&&!['เด็กหญิง','นางสาว'].includes(prefix))throw Error('คำนำหน้าชื่อไม่ตรงกับประเภทชาย/หญิง');
 const grades={kg:['อ.1','อ.2','อ.3'],lower:['ป.1','ป.2','ป.3'],upper:['football','athletics'].includes(event.sport)?['ป.4','ป.5','ป.6']:['ป.1','ป.2','ป.3','ป.4','ป.5','ป.6'],middle:['ม.1','ม.2','ม.3']};
 if(!grades[event.level]?.includes(input.grade))throw Error('ระดับชั้นไม่ตรงกับรุ่นแข่งขัน');
 const shirt=clean(input.shirt,5);if(shirt&&!/^\d{1,3}$/.test(shirt))throw Error('หมายเลขเสื้อใช้ตัวเลขไม่เกิน 3 หลัก');
 return {schoolNumber:school,schoolName:snapshot.config.teamNumbers[school],eventId:event.id,eventKey:eventKey(event),sport:event.sport,level:event.level,type:event.type,...(event.discipline ? {discipline:event.discipline,disciplineLabel:event.disciplineLabel} : {}),teamName:teamName(snapshot,school,event),prefix,first,last,grade:input.grade,shirt,coach:clean(input.coach,100),nameKey:nameKey(first,last)};
}
export function placement(snapshot,registration){
 if(snapshot.config.scoreSimulation?.active)throw Error('ผลจำลองยังเปิดอยู่ จึงยังออกเกียรติบัตรรางวัลไม่ได้');
 const keys=new Set([...Object.keys(snapshot.config.roster||{}),...Object.keys(snapshot.config.groupDraw?.assignments||{})]);
 const roster=new Map([...keys].map(k=>[k,{tieOrder:snapshot.config.roster?.[k]||'',numbers:snapshot.config.groupDraw?.assignments?.[k]}]));
 const draw=numberedRoster_(snapshot.matches,roster,snapshot.config.teamNumbers,snapshot.config.middleSchoolNumbers,snapshot.config.jointTeams,snapshot.config.scheduleTeams);
 const result=competition_(snapshot.matches,draw,true);
 const games=result.matches.filter(m=>m.sport===registration.sport&&m.level===registration.level&&m.type===registration.type);
 if(!games.length||games.some(m=>m.ready===false||m.homeScore===''||m.awayScore===''))throw Error('ต้องบันทึกผลรายการนี้ครบก่อนออกเกียรติบัตรรางวัล');
 const team=teamName(snapshot,registration.schoolNumber,registration);
 const final=games.find(m=>m.stage==='final'),third=games.find(m=>m.stage==='third');
 if(final){if(!final.winnerSide)throw Error('ยังไม่ระบุผู้ชนะคู่ชิง');if(final[final.winnerSide]===team)return 1;if(final[final.winnerSide==='home'?'away':'home']===team)return 2;if(!third?.winnerSide)throw Error('ยังไม่ระบุผู้ชนะคู่ชิงที่ 3');if(third[third.winnerSide]===team)return 3;if(third[third.winnerSide==='home'?'away':'home']===team)return 4;return null;}
 // Middle school league: same scoring/ranking used by the live competition rules.
 // Compute football 3/1, other sports one point per win, followed by score difference and scores for.
 const rows=new Map();for(const m of games){for(const n of [m.home,m.away])if(!rows.has(n))rows.set(n,{name:n,points:0,diff:0,for:0});const a=rows.get(m.home),b=rows.get(m.away),x=Number(m.homeScore),y=Number(m.awayScore);a.diff+=x-y;b.diff+=y-x;a.for+=x;b.for+=y;if(x>y)a.points+=registration.sport==='football'?3:1;else if(y>x)b.points+=registration.sport==='football'?3:1;else if(registration.sport==='football'){a.points++;b.points++;}}
 const ranked=[...rows.values()].sort((a,b)=>b.points-a.points||b.diff-a.diff||b.for-a.for);
 const index=ranked.findIndex(r=>r.name===team);if(index<0)throw Error('ไม่พบทีมในรายการนี้');if(index>=4)return null;const row=ranked[index];if(ranked.some((r,i)=>i!==index&&r.points===row.points&&r.diff===row.diff&&r.for===row.for))throw Error('สถิติเท่ากัน ต้องตัดสินอันดับก่อนออกเกียรติบัตรรางวัล');return index+1;
}

