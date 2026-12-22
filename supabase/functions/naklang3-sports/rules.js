import {sportTeamNumbers} from './team-numbering.js';
const SPORTS={football:'ฟุตบอล',volleyball:'วอลเลย์บอล',takraw:'ตะกร้อ',petanque:'เปตอง'};
const LEVELS={kg:'อนุบาล',lower:'ประถมต้น',upper:'ประถมปลาย',middle:'มัธยมต้น'};
const TYPES={boys:'ชาย',girls:'หญิง'};
const STAGES={group:'รอบกลุ่ม',league:'พบกันหมด',quarter:'รอบ 8 ทีม',semi:'รอบรองฯ',third:'ชิงที่ 3',final:'ชิงชนะเลิศ'};
const DAYS=[1,2,3,4];
const FIELDS=[
 ['F1','ฟุตบอลอนุบาล','football','kg'],['F2','ฟุตบอลประถมต้น 1','football','lower'],['F3','ฟุตบอลประถมต้น 2','football','lower'],['F4','ฟุตบอลสนามหลัก','football','upper,middle'],
 ['V1','วอลเลย์บอลประถม','volleyball','upper'],['V2','วอลเลย์บอลมัธยม','volleyball','upper,middle'],
 ['T1','ตะกร้อชาย','takraw','upper,middle','boys'],['T2','ตะกร้อหญิง','takraw','upper,middle','girls'],
 ['P1','เปตองสนาม 1','petanque','upper,middle'],['P2','เปตองสนาม 2','petanque','upper,middle'],['P3','เปตองสนาม 3','petanque','upper,middle'],
].map(([id,name,sport,levels,type=''])=>({id,name,sport,levels,type}));
const SCHOOLS=['บ้านท่าอุทัย','บ้านหนองด้วง','ซำขอนแก่น','บ้านโนนสวรรค์','บ้านโนนไหม','บ้านโนนสวาท','บ้านหนองกรุงศรี','บ้านภูพระโนนผักหวาน','บ้านโนนม่วง','บ้านโนนเมือง'];
const DURATION={football:{kg:25,lower:35,upper:41,middle:45},volleyball:60,takraw:30,petanque:90};
function duration({sport,level,durationMinutes}){
 if(Number.isInteger(durationMinutes)&&durationMinutes>0)return durationMinutes;
 return typeof DURATION[sport]==='number'?DURATION[sport]:DURATION[sport]?.[level];
}
const minutes=s=>Number(s.split(':')[0])*60+Number(s.split(':')[1]);
const clock=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function check(m,all,fields,settings,participants,{overrideSchedule=false}={}){
 const len=duration(m,settings),f=fields.find(x=>x.id===m.field);
 const pending=m.day==null&&!m.start;
 if(!Number.isInteger(len)||!TYPES[m.type]||!STAGES[m.stage]||!pending&&(!DAYS.includes(m.day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(m.start)))return 'วัน เวลา หรือรายการแข่งขันไม่ถูกต้อง';
 if(!m.home||!m.away||m.home===m.away||m.home.length>100||m.away.length>100||/^[=+\-@]/.test(m.home)||/^[=+\-@]/.test(m.away))return 'กรอกชื่อคู่แข่งขันสองทีมที่ต่างกัน';
 if((m.level==='middle'&&!['group','league','semi','third','final'].includes(m.stage))||(m.level!=='middle'&&m.stage==='league')||(m.stage==='group'&&!/^[ABCD]$/.test(m.group)))return 'ตรวจรอบการแข่งขันและรหัสกลุ่ม';
 if((m.homeScore==='')!==(m.awayScore==='')||[m.homeScore,m.awayScore].some(x=>x!==''&&!(Number.isInteger(x)&&x>=0&&x<=999)))return 'กรอกคะแนนทั้งสองทีมเป็นจำนวนเต็ม 0–999';
 let a,b;
 if(!f)return 'ไม่พบสนามแข่งขัน';
 if(!pending&&!overrideSchedule){
 a=minutes(m.start); b=a+len;
 const window=settings.eventDayWindows?.[eventKey_(m)]?.[m.day];
 const end=window?.end||(m.day===4?(settings.endDay4||settings.end):(settings.endBySport?.[m.sport]||settings.end));
 if(a<minutes(window?.start||(m.day===1?settings.minDay1:settings.minOther))||b>minutes(end)||(m.day===4&&!window&&settings.strictDay4&&b===minutes(end)))return 'เวลาคู่นี้อยู่นอกช่วงแข่งขัน';
 const rule=settings.fieldConversions?.[m.field]||{day:settings.convertDay,time:settings.convertTime};
 const conversion=(f?.id==='F2'||f?.id==='F3')&&Number(rule.day)>0;
 const at=conversion?Number(rule.day)*1440+minutes(rule.time):Infinity;
 const t=m.day*1440+a;
 const sharedFootball = settings.sharedFootballFields?.includes(f.id);
 const allowed=conversion&&t>=at?['upper','middle']:sharedFootball?['lower','upper','middle']:f.levels.split(',');
 if(!f||f.sport!==m.sport||!allowed.includes(m.level)||(f.type&&f.type!==m.type)||(conversion&&t<at&&m.day*1440+b>at))return 'สนามไม่รองรับรายการนี้ในช่วงเวลาที่เลือก';
 } else if(!overrideSchedule&&(f.sport!==m.sport||(f.type&&f.type!==m.type)))return 'สนามไม่รองรับรายการนี้';
 for(const n of all.filter(n=>n.id!==m.id)){
   const same=n.level===m.level&&n.type===m.type, sameSport=n.sport===m.sport;
   if(same&&sameSport&&m.stage===n.stage&&['group','league'].includes(m.stage)&&[n.home,n.away].includes(m.home)&&[n.home,n.away].includes(m.away))return 'มีคู่แข่งขันนี้ในรอบเดียวกันแล้ว';
   if(overrideSchedule||pending||n.day==null||!n.start)continue;
   const sameEvent=same&&sameSport;
   const absA=m.day*1440+a, absB=m.day*1440+b;
   const absC=n.day*1440+minutes(n.start), absD=absC+duration(n,settings);
   const eventRows=all.filter(row=>eventKey_(row)===eventKey_(m));
   const custom=eventRows.some(row=>row.stage==='quarter')||eventRows.some(row=>row.stage==='league')&&eventRows.some(row=>['third','final'].includes(row.stage));
   const rest=custom?0:30;
   const feeds=(early,late)=>early.stage==='league'&&['third','final'].includes(late.stage)||early.stage==='group'&&late.stage===(custom?'quarter':'semi')||early.stage==='quarter'&&late.stage==='semi'||
     early.stage==='semi'&&['final','third'].includes(late.stage);
   if(sameEvent&&((feeds(n,m)&&absA<absD+rest)||(feeds(m,n)&&absC<absB+rest)))
     return 'ต้องพักอย่างน้อย 30 นาทีหลังรอบก่อนหน้าของรายการนี้';
   if(Number(n.day)!==m.day)continue;
   const overlap=absA<absD&&absC<absB;
   if(n.field===m.field&&overlap)return 'สนามมีคิวชนกับ '+n.home+' พบ '+n.away;
   if(!same||!sameEvent&&[m.sport,n.sport].includes('takraw'))continue;
   const shared=participants
      ? participants(m,n).some(school=>participants(n,m).includes(school))
      : sameEvent&&[n.home,n.away].some(team=>team===m.home||team===m.away);
   if(shared&&absA<absD+rest&&absC<absB+rest)
     return 'โรงเรียนรุ่นและเพศเดียวกันมีคิวชนหรือพักไม่ครบ 30 นาที';

 }
 return '';
}
const COLUMNS=['id','day','start','sport','level','type','field','home','away','stage','group','homeScore','awayScore','published','tieWinner','scoreSets'];
function setResult_(sets) {
  if (!Array.isArray(sets) || sets.length > 3) throw new Error('กรอกผลได้สูงสุด 3 เซต');
  const wins = [0, 0];
  const points = [0, 0];
  for (const pair of sets) {
    if (!Array.isArray(pair) || pair.length !== 2 ||
        !pair.every(score => Number.isInteger(score) && score >= 0 && score <= 999)) {
      throw new Error('กรอกแต้มทั้งสองทีมในแต่ละเซตเป็นจำนวนเต็ม 0–999');
    }
    if (wins.includes(2)) throw new Error('จบการแข่งขันเมื่อทีมใดทีมหนึ่งชนะ 2 เซต');
    if (pair[0] === pair[1]) throw new Error('แต้มในเซตเดียวกันต้องมีผู้ชนะ');
    wins[pair[0] > pair[1] ? 0 : 1]++;
    points[0] += pair[0];
    points[1] += pair[1];
  }
  return {wins, points, finished: wins.includes(2)};
}
function usesSets_(sport){return sport==='volleyball'||sport==='takraw';}
function readSets_(value){
 if(!value)return [];
 try{
   const sets=JSON.parse(value);
   return setResult_(sets).finished?sets:[];
 }catch(error){return [];}
}
function scoreMatch_(m,input,prior){
 if(!usesSets_(m.sport)){m.scoreSets=[];return;}
 if(!Object.prototype.hasOwnProperty.call(input,'scoreSets')){
   if((prior ? (m.homeScore!==prior.homeScore||m.awayScore!==prior.awayScore) :
     (m.homeScore!==''||m.awayScore!=='')))throw new Error('กรุณาใช้หน้าแอดมินล่าสุดเพื่อกรอกแต้มรายเซต');
   m.scoreSets=prior?.scoreSets||[];
   return;
 }
 const sets=input.scoreSets;
 const result=setResult_(sets);
 if(sets.length&&!result.finished)throw new Error('บันทึกผลเมื่อทีมใดทีมหนึ่งชนะครบ 2 เซต');
 m.scoreSets=sets;
 if (!sets.length && m.sport === 'volleyball') {
   const [home, away] = [m.homeScore, m.awayScore];
   if (home === '' && away === '') return;
   if (!(home === 2 && [0, 1].includes(away) || away === 2 && [0, 1].includes(home))) {
     throw new Error('กรอกผลวอลเลย์บอลเป็น 2–0 หรือ 2–1 ตามฝั่งผู้ชนะ');
   }
   return;
 }
 m.homeScore=sets.length?result.wins[0]:'';
 m.awayScore=sets.length?result.wins[1]:'';
}
const FIELD_COLUMNS=['id','name','sport','levels','type'];


const ROSTER_SLOTS=['A1','A2','A3','A4','B1','B2','B3','C1','C2','C3','D1','D2','D3','1','2','3','4'];
const ROSTER_COLUMNS=['event',...ROSTER_SLOTS,'tieOrder'];
const TEAM_COLUMNS=['number','school'];
const TEAM_LOGO_COLUMNS=[...TEAM_COLUMNS,'logoUrl'];
const TEAM_NUMBERS=Array.from({length:10},(_,i)=>String(i+1));
const SEMI_LABELS=['แชมป์สายตามประกบ¹','รองแชมป์สายผลงานดีที่สุด','แชมป์สายที่เหลือ 1','แชมป์สายที่เหลือ 2'];
const eventKey_=m=>[m.sport,m.level,m.type].join(':');

function slotOf_(name){
 const group=/^สาย ([ABCD]) · ทีม ([1-4])$/.exec(name);
 if(group)return group[1]+group[2];
 return /^ทีม ([1-4])$/.exec(name)?.[1];
}

function bracketSource_(name){
 return /^อันดับ [1-4] พบกันหมด$/.test(name)||/^อันดับ [12] สาย [ABCD]$/.test(name)||SEMI_LABELS.includes(name)||/^(ชนะ|แพ้) [A-Z0-9]+-\d+$/.test(name);
}

function managed_(m){
 return [m.home,m.away].some(name=>slotOf_(name)||bracketSource_(name));
}

function scored_(m){
 return m.homeScore!==''&&m.awayScore!=='';
}

function tieResult_(m) {
 const tied = scored_(m) && m.homeScore === m.awayScore;
 const required = tied && ['quarter','semi','third','final'].includes(m.stage);
 const shootout = tied && m.sport === 'football' && m.homeScore === 0;
 if (!required && !shootout) return '';
 if (['home','away'].includes(m.tieWinner)) return m.tieWinner;
 if (required || m.tieWinner) throw new Error(shootout ? 'เลือกผู้ชนะการยิงจุดโทษ' : 'เลือกผู้ชนะจากการตัดสิน');
 return '';
}

function resultSide_(m){
 if(!scored_(m))return '';
 if(m.homeScore>m.awayScore)return 'home';
 if(m.homeScore<m.awayScore)return 'away';
 return m.tieWinner||'';
}

function compareRank_(a,b,normalized){
 const an=normalized?a.played:1,bn=normalized?b.played:1;
 for(const k of ['points','difference','goals']){
   const delta=b[k]*an-a[k]*bn;
   if(delta)return delta;
 }
 return 0;
}

function seedGroups_(matches,draw){
 const groups=['A','B','C'].map(group=>matches.filter(m=>m.stage==='group'&&m.group===group));
 const tieOrder=String(draw.tieOrder||'').split(',').filter(Boolean);
 const position=slot=>tieOrder.includes(slot)?tieOrder.indexOf(slot):Infinity;
 const compare=(a,b,normalized)=>compareRank_(a,b,normalized)||(position(a.name)===position(b.name)?0:position(a.name)-position(b.name));
 const champions=[],runners=[];
 for(const group of groups){
   if(!group.length||group.some(m=>!scored_(m)))return {};
   const rows=new Map();
   for(const m of group){
     for(const [label,own,opp] of [[m.home,m.homeScore,m.awayScore],[m.away,m.awayScore,m.homeScore]]){
       const name=slotOf_(label)||label;
       if(!rows.has(name))rows.set(name,{name,label,group:m.group,played:0,points:0,difference:0,goals:0});
       const row=rows.get(name);
       row.played++;
       row.points+=own>opp?(m.sport==='football'?3:1):own===opp&&m.sport==='football'?1:0;
       row.difference+=own-opp;
       row.goals+=own;
     }
   }
   const rank=[...rows.values()].sort((a,b)=>compare(a,b,false));
   if(rank.length<2||compare(rank[0],rank[1],false)===0||rank[2]&&compare(rank[1],rank[2],false)===0)return {pendingTie:true};
   champions.push(rank[0]);
   runners.push(rank[1]);
 }
 runners.sort((a,b)=>compare(a,b,true));
 if(compare(runners[0],runners[1],true)===0)return {pendingTie:true};
 const wildcard=runners[0];
 const opponentIndex=('ABC'.indexOf(wildcard.group)+1)%3;
 return {wildcard,opponent:champions[opponentIndex],others:champions.filter((_,i)=>i!==opponentIndex)};
}

function events_(matches){
 const events=new Map();
 for(const m of matches){
   const k=eventKey_(m);
   if(!events.has(k))events.set(k,[]);
   events.get(k).push(m);
 }
 return events;
}

function slots_(event){
 const used=new Set(event.flatMap(m=>[slotOf_(m.home),slotOf_(m.away)]));
 return ROSTER_SLOTS.filter(slot=>used.has(slot));
}

function numberedRoster_(matches,roster,teamNumbers,middleSchoolNumbers=[],jointTeams={},registered={}){
 if(!teamNumbers)return roster;
 const result=new Map();
 for(const [key,event] of events_(matches)){
   const slots=slots_(event);
   if(slots.length>TEAM_NUMBERS.length)throw new Error('รายการมีเลขทีมเกินจำนวนที่กำหนด');
   const isMiddle=event[0].level==='middle';
   const savedNumbers=roster.get(key)?.numbers;
   const selected=Array.isArray(middleSchoolNumbers)&&middleSchoolNumbers.length===4?middleSchoolNumbers:[];
   const entries=sportTeamNumbers(teamNumbers,key,jointTeams,isMiddle?selected:TEAM_NUMBERS).filter(entry=>!registered[key]||registered[key].includes(entry.number));
   const numbers=Object.fromEntries(slots.map((slot,i)=>[slot,savedNumbers?.[slot]||entries[i]?.number||'']));
   const schools=Object.fromEntries(entries.map(entry=>[entry.number,entry.school]));
   if(savedNumbers&&(new Set(Object.values(numbers)).size!==slots.length||Object.values(numbers).some(number=>!Object.hasOwn(schools,number))))throw new Error('เลขทีมในผลสุ่มสายไม่ครบหรือซ้ำกัน');
   const names=Object.fromEntries(slots.map(slot=>[slot,schools[numbers[slot]]||'']));
   result.set(key,{...roster.get(key),...names,numbers});
 }
 return result;
}

function groupDrawPlans(matches,teamNumbers,jointTeams={},registered={}){
 return [...events_(matches)].filter(([,event])=>event.some(match=>match.stage==='group')).map(([key,event])=>{
   const games=event.filter(match=>match.stage==='group');
   return {key,sport:games[0].sport,slots:slots_(games),
     groups:['A','B','C'].map(group=>slots_(games.filter(match=>match.group===group))).filter(group=>group.length),
     entries:sportTeamNumbers(teamNumbers,key,jointTeams).filter(entry=>!registered[key]||registered[key].includes(entry.number))};
 });
}

function competition_(matches,roster,canEdit){
 const events=events_(matches),resolved=new Map(),draws=[],qualifiers=[];
 for(const [key,event] of events){
   const draw=roster.get(key)||{};
   const slots=slots_(event);
   const {sport,level,type}=event[0];
   const quarterFormat=event.some(m=>m.stage==='quarter');
   const seeds=quarterFormat?{}:seedGroups_(event,draw);
   const named=label=>{const slot=slotOf_(label);return slot?draw[slot]||'':label;};
   const display=label=>{const slot=slotOf_(label),number=draw.numbers?.[slot];return number?'ทีม '+number:level==='middle'&&slot?'รอกำหนดโรงเรียนขยายโอกาส '+slot:label;};
   if(canEdit&&slots.length)draws.push({key,sport,level,type,slots,numbers:draw.numbers||{},teams:Object.fromEntries(slots.map(slot=>[slot,draw[slot]||''])),tieOrder:String(draw.tieOrder||'')});
   if(seeds.wildcard)qualifiers.push({sport,level,type,group:seeds.wildcard.group,team:named(seeds.wildcard.label)||display(seeds.wildcard.label)});
   else if(seeds.pendingTie)qualifiers.push({sport,level,type,pendingTie:true});
   const semiTeams=seeds.wildcard?[seeds.opponent,seeds.wildcard,...seeds.others].map(seed=>named(seed.label)):[];
   function participant(label){
     const leagueRank=/^อันดับ ([1-4]) พบกันหมด$/.exec(label);
     const rank=/^อันดับ ([12]) สาย ([ABCD])$/.exec(label)||leagueRank;
     if(rank){
       const games=event.filter(m=>leagueRank?m.stage==='league':m.stage==='group'&&m.group===rank[2]);
       if(!games.length||games.some(m=>!scored_(m)))return '';
       const table=new Map();
       for(const game of games)for(const [name,own,opp] of [[game.home,game.homeScore,game.awayScore],[game.away,game.awayScore,game.homeScore]]){
         if(!table.has(name))table.set(name,{name,points:0,difference:0,goals:0});
         const row=table.get(name);row.points+=own>opp?(game.sport==='football'?3:1):own===opp&&game.sport==='football'?1:0;row.difference+=own-opp;row.goals+=own;
       }
       const order=String(draw.tieOrder||'').split(',');
       const rows=[...table.values()].sort((a,b)=>compareRank_(a,b,false));
       if(rows.length<Number(rank[1]))return '';
       const tiedRows=rows.filter(row=>compareRank_(row,rows[Number(rank[1])-1],false)===0);
       if(tiedRows.length>1){
         if(!tiedRows.every(row=>order.includes(slotOf_(row.name))))return '';
         rows.sort((a,b)=>compareRank_(a,b,false)||order.indexOf(slotOf_(a.name))-order.indexOf(slotOf_(b.name)));
       }
       return named(rows[Number(rank[1])-1].name);
     }
     const index=SEMI_LABELS.indexOf(label);
     if(index>=0)return semiTeams[index]||'';
     const dep=/^(ชนะ|แพ้) ([A-Z0-9]+-\d+)$/.exec(label);
     if(dep){
       const previous=resolved.get(dep[2]);
       if(!previous||eventKey_(previous)!==key||!previous.winnerSide)return '';
       const win=previous.winnerSide;
       return dep[1]==='ชนะ'?previous[win]:(win==='home'?previous.away:previous.home);
     }
     return named(label);
   }
   for(const m of [...event].sort((a,b)=>({group:0,league:0,quarter:1,semi:2,third:3,final:3}[a.stage]??0)-({group:0,league:0,quarter:1,semi:2,third:3,final:3}[b.stage]??0))){
     const home=participant(m.home),away=participant(m.away);
     const ready=Boolean(home&&away);
     const winnerSide=ready?resultSide_(m):'';
     const {_row,...match}=m;
     resolved.set(m.id,{...match,home:home||display(m.home),away:away||display(m.away),ready,winnerSide,
       ...(canEdit?{rawHome:m.home,rawAway:m.away,managed:managed_(m)}:{})});
   }
 }
 return {matches:matches.map(m=>resolved.get(m.id)),draws,qualifiers};
}

function validateTeamName_(value){
 if(typeof value!=='string'||value.length>100)throw new Error('ชื่อทีมไม่ถูกต้อง');
 const name=value.trim();
 if(/^[=+\-@]/.test(name)||/^ทีม\s+\d+$/.test(name)||slotOf_(name)||bracketSource_(name))throw new Error('ชื่อทีมไม่ถูกต้อง');
 return name;
}

function checkDependencies_(before,after,priorRoster,nextRoster){
 const recorded=competition_(before,priorRoster,true).matches.filter(scored_);
 const updated=new Map(competition_(after,nextRoster,true).matches.map(m=>[m.id,m]));
 for(const old of recorded){
   const next=updated.get(old.id);
   if(next&&scored_(next)&&(old.home!==next.home||old.away!==next.away))throw new Error('กรุณาล้างผลของคู่รอบถัดไปที่ได้รับผลกระทบก่อน');
 }
}

export { duration, minutes, clock, groupDrawPlans, check, scoreMatch_, scored_, managed_, tieResult_, resultSide_, eventKey_, slots_, competition_, numberedRoster_, validateTeamName_, checkDependencies_, TEAM_NUMBERS, COLUMNS, FIELDS, SCHOOLS };

