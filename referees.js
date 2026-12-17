import {affiliations, pools, possible, preferred} from './referee-data.js?v=20261217-1';

const laterRounds = new Set(['semi', 'third', 'final']);
const municipality = 'อบต.โนนเมือง';
const preferenceKey = names => [...names].sort().join('|');

function candidates(match) {
  const groups = pools[match.sport];
  if (!groups) return [];
  if (match.sport !== 'football') {
    return Object.entries(groups).map(([letter, names]) => ({label: 'ชุด ' + letter, names}));
  }
  const names = groups[match.level] || [];
  if (match.level === 'kg') return names.map(name => ({label: '', names: [name]}));
  if (match.level === 'lower') {
    return names.flatMap((name, i) => names.slice(i + 1).map(other => ({label: '', names: [name, other]})));
  }
  return names.length ? [{label: municipality, names}] : [];
}

function schoolsFor(match) {
  if (match.ready === false) return possible[match.id] || [];
  return [match.home, match.away].flatMap(team => team.split(/และ(?=โรงเรียน)/));
}

function startMinute(start) {
  const [hour, minute] = start.split(':').map(Number);
  return hour * 60 + minute;
}

export function assignReferees(matches, duration) {
  const result = new Map();
  const busy = new Map();
  const jobs = matches.flatMap(match => {
    if (!match.day || !match.start) return [];
    const options = candidates(match);
    if (!options.length) return [];
    const external = options[0].label === municipality;
    const later = laterRounds.has(match.stage);
    if (later && match.ready === false) {
      if (external) result.set(match.id, {...options[0], status: 'รายชื่อคณะกรรมการ · รอทีมเข้ารอบ'});
      return [];
    }
    if (match.ready === false && !possible[match.id]?.length) return [];
    const schools = schoolsFor(match);
    const neutral = options.filter(option => option.names.every(name =>
      !(affiliations[name] || []).some(school => schools.includes(school))));
    const saved = preferred[match.id];
    if (saved) {
      const key = preferenceKey(saved.names);
      neutral.sort((a, b) => Number(preferenceKey(b.names) === key) - Number(preferenceKey(a.names) === key));
    }
    return [{match, external, later, neutral, options, start: startMinute(match.start)}];
  });

  jobs.sort((a, b) => Number(a.later) - Number(b.later) ||
    Number(!preferred[a.match.id]) - Number(!preferred[b.match.id]) ||
    a.neutral.length - b.neutral.length || a.match.day - b.match.day ||
    a.start - b.start || a.match.id.localeCompare(b.match.id));

  for (const {match, external, later, neutral, options, start} of jobs) {
    const length = duration(match);
    if (!Number.isFinite(length) || length <= 0) continue;
    const end = start + length;
    const chosen = neutral.find(({names}) => names.every(name =>
      !(busy.get(name) || []).some(slot => slot.day === match.day && start < slot.end && slot.start < end)));
    if (chosen) {
      for (const name of chosen.names) {
        if (!busy.has(name)) busy.set(name, []);
        busy.get(name).push({day: match.day, start, end});
      }
      result.set(match.id, {...chosen, status: match.ready === false ? 'สำรอง' : later ? 'จัดอัตโนมัติ' : ''});
    } else if (external) {
      result.set(match.id, {...options[0], status: 'คณะกรรมการมีคิวพร้อมกัน · รอยืนยันผู้ลงสนาม'});
    } else {
      result.set(match.id, {names: [], status: match.ready === false ? 'รอยืนยันทีมเข้ารอบและกรรมการ' : 'รอจัดกรรมการ'});
    }
  }
  return result;
}
