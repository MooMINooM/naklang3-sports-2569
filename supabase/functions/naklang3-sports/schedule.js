import {clock, duration, eventKey_, FIELDS, numberedRoster_, competition_, check, TEAM_NUMBERS} from './rules.js';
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
  for (const event of events) {
    const key = eventKey_(event);
    if (occupied.has(key)) continue;
    const confirmed = config.confirmedTeams?.[key];
    if (!confirmed?.length) continue;
    const middle = event.level === 'middle';
    const entries = entriesForEvent(config,event).filter(entry => confirmed.includes(entry.number));
    if (entries.length !== confirmed.length) throw Error('ทะเบียนทีมเปลี่ยน กรุณายืนยันทีมของรายการนี้ใหม่: '+eventLabel(event));
    if (entries.length < (middle ? 2 : 6)) {
      problems.push(eventLabel(event) + ' (' + entries.length + ' ทีม)');
      continue;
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
  if (problems.length) throw Error('ทีมที่แอดมินยืนยันยังไม่พอตามรูปแบบการแข่งขัน: '+problems.join(', '));
  if (!pending.length) throw Error('ยังไม่มีรายการใหม่ที่ยืนยันทีมแล้ว กรุณาบันทึกทีมลงแข่งรายรายการก่อน');
  const all = [...matches,...pending];
  const draw = numberedRoster_(all,roster,config.teamNumbers,config.middleSchoolNumbers,config.jointTeams,registered);
  const participants = scheduleParticipants(all,draw,config);
  const stageOrder = {group:0,league:0,semi:1,third:2,final:2};
  pending.sort((a,b) => stageOrder[a.stage]-stageOrder[b.stage] || duration(b)-duration(a));
  const scheduled = [...matches];
  for (const row of pending) {
    let placed=false;
    for(let day=1;day<=4&&!placed;day++){
      const opening=day===1?config.settings.minDay1:config.settings.minOther;
      const [hour,minute]=opening.split(':').map(Number);
      for(let time=hour*60+minute;time<18*60&&!placed;time+=5){
        for(const field of FIELDS.filter(field => field.sport===row.sport && (!field.type||field.type===row.type))){
          Object.assign(row,{day,start:clock(time),field:field.id});
          if(check(row,scheduled,FIELDS,config.settings,participants))continue;
          scheduled.push(row);
          placed=true;
          break;
        }
      }
    }
    if(!placed)throw Error('หาช่วงที่ตรงกติกาไม่ได้สำหรับ '+eventKey_(row)+' '+row.stage+' กรุณาตรวจช่วงเวลาและสนาม');
  }
  return {matches:scheduled,scheduleTeams:registered,created:pending.length};
}
