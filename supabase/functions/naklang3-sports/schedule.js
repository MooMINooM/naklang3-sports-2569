import {createGroupDraw} from './group-draw.js';
import {clock, duration, minutes, groupDrawPlans, eventKey_, FIELDS, numberedRoster_, competition_, check, TEAM_NUMBERS} from './rules.js';
import {sportTeamNumbers} from './team-numbering.js';

export function scheduleParticipants(matches, draw, config) {
  const resolved = new Map(competition_(matches, draw, true).matches.map(match => [match.id, match]));
  const names = new Map();
  for (const match of matches) {
    const key = eventKey_(match);
    if (names.has(key)) continue;
    const pool = match.level === 'middle' ? config.middleSchoolNumbers : TEAM_NUMBERS;
    names.set(key, new Map(sportTeamNumbers(config.teamNumbers, key, config.jointTeams, pool)
      .filter(entry => entry.school)
      .map(entry => [entry.school, entry.sourceNumbers.map(number => config.teamNumbers[number]).filter(Boolean)])));
  }
  return (match, other) => {
    const key = eventKey_(match);
    const row = resolved.get(match.id);
    const lookup = names.get(key);
    const schools = name => lookup?.get(name) || (Object.values(config.teamNumbers).includes(name) ? [name] : []);
    if (row?.ready) return [...schools(row.home), ...schools(row.away)];
    if (eventKey_(other) === key) return [];
    return Object.entries(draw.get(key) || {}).filter(([slot]) => /^(?:[ABC][1-4]|[1-4])$/.test(slot)).flatMap(([, name]) => schools(name));
  };
}

function eventLabel({sport,level,type}) {
  return [{football:'ฟุตบอล',volleyball:'วอลเลย์บอล',takraw:'ตะกร้อ',petanque:'เปตอง'}[sport],
    {kg:'อนุบาล',lower:'ประถมต้น',upper:'ประถมปลาย',middle:'มัธยมต้น'}[level],
    {boys:'ชาย',girls:'หญิง'}[type]].filter(Boolean).join(' ');
}

export function entriesForEvent(config,event) {
  return sportTeamNumbers(config.teamNumbers,eventKey_(event),config.jointTeams,
    event.level === 'middle' ? config.middleSchoolNumbers || [] : TEAM_NUMBERS).filter(entry=>entry.school);
}

export function createSchedule(snapshot, roster) {
  const {config, matches, events} = snapshot;
  const occupied = new Set(matches.map(eventKey_));
  const registered = {...config.scheduleTeams};
  const pending = [], problems = [];
  const minimumByTeam = new Map();
  for (const event of events) {
    const key = eventKey_(event);
    if (occupied.has(key)) continue;
    const entries = entriesForEvent(config,event);
    if (!entries.length) continue;
    const middle = event.level === 'middle';
    if (entries.length < (middle ? 2 : 6)) {
      problems.push(eventLabel(event) + ' (' + entries.length + ' ทีม)');
      continue;
    }
    const minimumMatches=middle?entries.length-1:Math.floor(entries.length/3)-1;
    for(const entry of entries.filter(()=>event.sport!=='takraw'))for(const number of entry.sourceNumbers){
      const key=[number,event.level,event.type].join(':');
      minimumByTeam.set(key,(minimumByTeam.get(key)||0)+minimumMatches*duration(event));
    }
    registered[key] = entries.map(entry => entry.number);
    const prefix = 'AUTO' + key.replaceAll(':','').toUpperCase();
    let sequence = 0;
    const add = (home,away,stage,group='') => {
      const row = {id:prefix+'-'+(++sequence),eventId:event.id,sport:event.sport,level:event.level,type:event.type,
        home,away,stage,group,homeScore:'',awayScore:'',scoreSets:[],tieWinner:'',published:false};
      pending.push(row);
      return row.id;
    };
    const pairs = (labels,stage,group) => {
      for (let i=0;i<labels.length;i++) for(let j=i+1;j<labels.length;j++) add(labels[i],labels[j],stage,group);
    };
    if (middle) {
      pairs(entries.map((_,i) => 'ทีม '+(i+1)),'league','');
      continue;
    }
    for (const [index, group] of ['A','B','C'].entries()) {
      const size=Math.floor(entries.length/3)+(index<entries.length%3?1:0);
      pairs(Array.from({length:size},(_,i) => 'สาย '+group+' · ทีม '+(i+1)),'group',group);
    }
    const first=add('แชมป์สายตามประกบ¹','รองแชมป์สายผลงานดีที่สุด','semi');
    const second=add('แชมป์สายที่เหลือ 1','แชมป์สายที่เหลือ 2','semi');
    add('แพ้ '+first,'แพ้ '+second,'third');
    add('ชนะ '+first,'ชนะ '+second,'final');
  }
  if (problems.length) throw Error('ทีมที่มีเลขจับสลากยังไม่พอตามรูปแบบการแข่งขัน: '+problems.join(', '));
  if (!pending.length) throw Error('ยังไม่มีรายการใหม่พร้อมสร้างโปรแกรม กรุณาตรวจทะเบียนเลขจับสลากและโรงเรียนรุ่นมัธยม');
  const {settings}=config;
  const latest=Math.max(minutes(settings.end),...Object.values(settings.endBySport||{}).map(minutes));
  const capacity=latest-minutes(settings.minDay1)+2*(latest-minutes(settings.minOther))+
    minutes(settings.endDay4||settings.end)-minutes(settings.minOther);
  const overloaded=[...minimumByTeam].filter(([,total])=>total>capacity);
  if(overloaded.length)throw Error('จัดครบไม่ได้ภายใต้กติกาห้ามทีมรุ่นและเพศเดียวกันแข่งซ้อน: '+
    overloaded.map(([key,total])=>{const [number,level,type]=key.split(':');return config.teamNumbers[number]+' '+eventLabel({level,type})+' ต้องแข่งอย่างน้อย '+total+' นาที';}).join(' · ')+
    ' แต่มีเวลารวมสูงสุด '+capacity+' นาทีต่อทีม (ยังไม่รวมพักและรอบตัดเชือก)');

  const all = [...matches,...pending];
  const plans=groupDrawPlans(pending,config.teamNumbers,config.jointTeams,registered);
  const stageOrder={group:0,league:0,semi:1,third:2,final:2};
  const previous=config.groupDraw;
  let failure;
  for(let attempt=0;attempt<5;attempt++){
    const groupDraw=plans.length?createGroupDraw(plans,crypto.randomUUID(),{},2500):null;
    const trialRoster=new Map(roster);
    for(const [key,numbers] of Object.entries(groupDraw?.assignments||{}))trialRoster.set(key,{numbers});
    const draw=numberedRoster_(all,trialRoster,config.teamNumbers,config.middleSchoolNumbers,config.jointTeams,registered);
    const participants=scheduleParticipants(all,draw,config);
    const priorities=attempt%2?['volleyball','football','petanque','takraw']:['petanque','volleyball','football','takraw'];
    const tieBreak=new Map(pending.map(match=>[match.id,Math.random()]));
    const order=[...pending].sort((a,b)=>stageOrder[a.stage]-stageOrder[b.stage] ||
      (attempt===2?Number(b.level==='middle')-Number(a.level==='middle'):0) ||
      priorities.indexOf(a.sport)-priorities.indexOf(b.sport) || duration(b)-duration(a) ||
      (attempt>0?tieBreak.get(a.id)-tieBreak.get(b.id):0));
    const scheduled=[...matches];
    failure=null;
    for(const item of order){
      const row={...item};
      let placed=false;
      const compatible=FIELDS.filter(field=>field.sport===row.sport&&(!field.type||field.type===row.type));
      for(let day=1;day<=4&&!placed;day++){
        const opening=day===1?settings.minDay1:settings.minOther;
        const closing=day===4?(settings.endDay4||settings.end):(settings.endBySport?.[row.sport]||settings.end);
        for(let time=minutes(opening);time+duration(row)<=minutes(closing)&&!placed;time+=5){
          for(const field of compatible){
            Object.assign(row,{day,start:clock(time),field:field.id});
            if(check(row,scheduled,FIELDS,settings,participants))continue;
            scheduled.push(row);
            placed=true;
            break;
          }
        }
      }
      if(!placed){failure=row;break;}
    }
    if(!failure){
      if(groupDraw){
        groupDraw.assignments={...previous?.assignments,...groupDraw.assignments};
        groupDraw.events=Object.keys(groupDraw.assignments).length;
        groupDraw.createdAt=new Date().toISOString();
      }
      return {matches:scheduled,scheduleTeams:registered,created:pending.length,groupDraw:groupDraw||previous};
    }
  }
  throw Error('ลองจัดสายและคิวแล้ว 5 แบบ ยังจัด '+eventLabel(failure)+' ไม่ลงภายใต้กติกาปัจจุบัน');
}
