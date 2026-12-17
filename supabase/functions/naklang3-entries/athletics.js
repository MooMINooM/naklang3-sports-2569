import {eligible} from './domain.js';

function entrantsFor(event, registrations, snapshot) {
  const rows = registrations.filter(row => row.eventId === event.id && row.status === 'approved' &&
    eligible(snapshot, row.schoolNumber, event) && snapshot.config.teamNumbers[row.schoolNumber] === row.schoolName);
  rows.sort((a, b) => Number(a.schoolNumber) - Number(b.schoolNumber) || a.id.localeCompare(b.id));
  const fullName = row => row.prefix + row.first + ' ' + row.last;
  if (event.discipline !== 'relay') {
    return rows.map(row => ({id: row.id, school: row.schoolName, names: [fullName(row)], revision: row.id}));
  }
  const teams = new Map();
  for (const row of rows) {
    if (!teams.has(row.schoolNumber)) teams.set(row.schoolNumber, []);
    teams.get(row.schoolNumber).push(row);
  }
  return [...teams.entries()].filter(([, members]) => members.length === 4)
    .map(([number, members]) => ({
      id: 'relay:' + number,
      school: members[0].schoolName,
      names: members.map(fullName),
      revision: members.map(row => row.id).join('|'),
    }));
}

function buildRound(key, entrants, saved) {
  const revision = JSON.stringify(entrants.map(entry => [entry.id, entry.revision]));
  const valid = saved?.revision === revision &&
    saved.order.length === entrants.length &&
    new Set(saved.order).size === entrants.length &&
    entrants.every(entry => saved.order.includes(entry.id));
  const order = valid ? saved.order : [];
  return {key, entrants, revision, order};
}

function buildRace(event, doc, snapshot) {
  const entrants = entrantsFor(event, doc.registrations, snapshot);
  const saved = doc.athleticsResults?.[event.id] || {};
  const overCapacity = entrants.length > 10;
  const groups = ['A', 'B'].map((key, parity) =>
    buildRound(key, overCapacity ? [] : entrants.filter((_, index) => index % 2 === parity), saved[key]));
  const ready = !overCapacity && entrants.length > 0 &&
    groups.every(group => group.order.length === group.entrants.length);
  const finalists = ready ? groups.flatMap(group => group.order.slice(0, 2)
    .map(id => group.entrants.find(entry => entry.id === id))) : [];
  return {groups, final: buildRound('final', finalists, saved.final), ready, count: entrants.length, overCapacity};
}

export function athleticsView(events, doc, snapshot, admin = false) {
  function viewRound(round) {
    return {
      key: round.key,
      rows: round.entrants.map((entry, index) => ({
        lane: index + 1,
        school: entry.school,
        place: round.order.indexOf(entry.id) + 1 || null,
        ...(admin ? {id: entry.id, names: entry.names} : {}),
      })),
    };
  }
  return events.filter(event => event.sport === 'athletics').map(event => {
    const race = buildRace(event, doc, snapshot);
    return {
      id: event.id, level: event.level, discipline: event.discipline, disciplineLabel: event.disciplineLabel, type: event.type,
      count: race.count, overCapacity: race.overCapacity, finalReady: race.ready,
      groups: race.groups.map(viewRound), final: viewRound(race.final),
    };
  });
}

export function saveAthleticsResult(event, input, doc, snapshot) {
  if (!event || event.sport !== 'athletics') throw Error('ไม่พบรายการกรีฑา');
  const race = buildRace(event, doc, snapshot);
  const round = [...race.groups, race.final].find(item => item.key === input.round);
  if (!round || race.overCapacity || !round.entrants.length) throw Error('รอบนี้ยังไม่มีรายชื่อพร้อมลงผล');
  const {order} = input;
  if (!Array.isArray(order) || order.length !== round.entrants.length ||
    new Set(order).size !== order.length || !round.entrants.every(entry => order.includes(entry.id))) {
    throw Error('ระบุอันดับให้ครบทุกช่องวิ่งโดยไม่ซ้ำกัน');
  }
  doc.athleticsResults ??= {};
  doc.athleticsResults[event.id] ??= {};
  doc.athleticsResults[event.id][round.key] = {revision: round.revision, order};
}
