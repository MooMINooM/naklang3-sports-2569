import {eventKey_, competition_, TEAM_NUMBERS} from './rules.js';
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
    return Object.entries(draw.get(key) || {}).filter(([slot]) => /^(?:[ABCD][1-4]|[1-4])$/.test(slot)).flatMap(([, name]) => schools(name));
  };
}

export function catalogGroupPlans(events,config) {
  return events.filter(event=>event.level!=='middle').map(event=>{
    const key=eventKey_(event);
    const entries=sportTeamNumbers(config.teamNumbers,key,config.jointTeams).filter(entry=>entry.school);
    const groups=['A','B','C'].map((letter,index)=>
      Array.from({length:Math.floor(entries.length/3)+(index<entries.length%3?1:0)},(_,slot)=>letter+(slot+1)));
    return {key,sport:event.sport,entries,groups,slots:groups.flat()};
  }).filter(plan=>plan.entries.length>=6);
}

export function groupPreview(events,config) {
  return catalogGroupPlans(events,config).flatMap(plan=>{
    const assignments=config.groupDraw?.assignments?.[plan.key];
    if(!assignments)return [];
    return [{key:plan.key,groups:plan.groups.map(group=>group.map(slot=>({
      slot,school:plan.entries.find(entry=>entry.number===assignments[slot])?.school||''
    })))}];
  });
}
