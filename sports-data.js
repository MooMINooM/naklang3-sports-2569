import {standingWinner, standingPoints} from './supabase/functions/naklang3-sports/standing-points.js';

export const SPORTS = {football: 'ฟุตบอล', volleyball: 'วอลเลย์บอล', takraw: 'ตะกร้อ', petanque: 'เปตอง'};
export const LEVELS = {kg: 'อนุบาล', lower: 'ประถมต้น', upper: 'ประถมปลาย', middle: 'มัธยมต้น'};
export const levelName = (level, sport) => ['volleyball','takraw','petanque'].includes(sport) && level === 'upper' ? 'ประถม' : LEVELS[level];
export const TYPES = {boys: 'ชาย', girls: 'หญิง'};
export const REGISTRATION_SPORTS = {...SPORTS, athletics: 'กรีฑา'};
export function registrationEventLabel(event) {
  return [levelName(event.level, event.sport) + ' ' + TYPES[event.type], event.disciplineLabel].filter(Boolean).join(' · ');
}
export const STAGES = {group: 'รอบแบ่งกลุ่ม', league: 'พบกันหมด', quarter: 'รอบ 8 ทีม', semi: 'รอบรองชนะเลิศ', third: 'ชิงอันดับ 3', final: 'ชิงชนะเลิศ'};
export const DAYS = {1: 'วันที่ 1', 2: 'วันที่ 2', 3: 'วันที่ 3', 4: 'วันที่ 4'};

const durations = {football: {kg: 25, lower: 35, upper: 41, middle: 45}, volleyball: 60, takraw: 30, petanque: 90};
const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
export const usesSets = sport => sport === 'volleyball' || sport === 'takraw';
export function setResult(sets) {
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

export const hasScore = match => match.homeScore !== '' && match.awayScore !== '';

export function penaltyWinner(match) {
  return match.sport === 'football' && Number.isInteger(match.homeScore) && match.homeScore === match.awayScore
    ? match.winnerSide || '' : '';
}

export function displayedScore(match, side) {
  const score = String(match[side + 'Score']);
  if (penaltyWinner(match) !== side) return score;
  return side === 'home' ? 'P ' + score : score + ' P';
}
export function duration({sport, level, durationMinutes}) {
  if (Number.isInteger(durationMinutes) && durationMinutes > 0) return durationMinutes;
  return sport === 'football' ? durations.football[level] : durations[sport];
}
export const minutes = time => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};
export const clock = value => [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0')).join(':');
export const scheduled = m => Number(m.day) >= 1 && Number(m.day) <= 4 && Boolean(m.start);
export const scheduleText = m => scheduled(m) ? DAYS[m.day] + ' ' + m.start + ' น.' : 'รอกำหนดเวลา';
export const ordered = matches => [...matches].sort((a, b) =>
  (a.day ?? 99) - (b.day ?? 99) || String(a.start ?? '').localeCompare(String(b.start ?? '')) || a.field.localeCompare(b.field) || a.id.localeCompare(b.id));
export const fieldName = (fields, id) => fields.find(field => field.id === id)?.name || id;
export const blank = {matches: [], schools: [], fields: [], settings: {minDay1: '10:15', minOther: '08:00', end: '17:30'}};

export function options(values, selected, placeholder) {
  const first = placeholder ? '<option value="">' + escapeHtml(placeholder) + '</option>' : '';
  return first + Object.entries(values).map(([value, label]) =>
    '<option value="' + escapeHtml(value) + '"' + (value === String(selected) ? ' selected' : '') +
    '>' + escapeHtml(label) + '</option>').join('');
}

export function standings(matches, sport) {
  const groups = new Map();
  for (const match of matches) {
    if (match.sport !== sport || !['group', 'league'].includes(match.stage)) continue;

    const groupKey = [match.level, match.type, match.group].join('|');
    if (!groups.has(groupKey)) groups.set(groupKey, {match, teams: new Map()});
    const {teams} = groups.get(groupKey);
    const points = match.scoreSets?.length ? setResult(match.scoreSets).points : null;
    const winner = hasScore(match) ? standingWinner(match) : '';
    const sides = [[match.home, match.homeScore, match.awayScore], [match.away, match.awayScore, match.homeScore]];
    for (const [side, [name, score, opponent]] of sides.entries()) {
      if (!teams.has(name)) teams.set(name, {name, played: 0, wins: 0, ties: 0, losses: 0, points: 0, difference: 0, goals: 0, setPoints: 0, setAgainst: 0, setMatches: 0});
      if (!hasScore(match)) continue;

      const team = teams.get(name);
      team.played++;
      if (points) {
        team.setPoints += points[side];
        team.setAgainst += points[1 - side];
        team.setMatches++;
      }
      team.difference += Number(score) - Number(opponent);
      team.goals += Number(score);
      const teamSide = side === 0 ? 'home' : 'away';
      team.points += standingPoints(sport, winner, teamSide);
      if (winner === teamSide) team.wins++;
      else if (!winner) team.ties++;
      else team.losses++;
    }
  }

  const compare = (a, b) => b.points - a.points || b.difference - a.difference || b.goals - a.goals;
  return Array.from(groups.values(), ({match, teams}) => {
    const rows = Array.from(teams.values()).sort((a, b) => compare(a, b) || a.name.localeCompare(b.name, 'th'));
    return {match, rows: rows.map(row => ({...row, rank: rows.findIndex(other => compare(other, row) === 0) + 1}))};
  });
}
