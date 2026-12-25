import {eligible} from './domain.js';

const schoolLanes = [
  [/โนนเมือง/, 4, 2, 5, 4],
  [/ภูพระ/, 6, 6, 10, 2],
  [/หนองก[ุร]+งศรี/, 7, 9, 2, 3],
  [/โนนม่วง/, 9, 7, 6, 1],
  [/โนนไหม/, 5, 4, 7],
  [/โนนสวรรค์/, 2, 1, 3],
  [/โนนสวาท/, 3, 5, 4],
  [/หนองด้วง/, 1, 10, 8],
  [/ท่าอุทัย/, 10, 8, 1],
  [/ซำขอนแก่น/, 8, 3, 9],
];
const laneColumn = {kg: 1, lower: 2, upper: 3, middle: 4};

function groupSlots(event, entrants, snapshot) {
  const groups = [[], []];
  const lanes = new Map();
  for (const school of Object.values(snapshot.config.teamNumbers || {})) {
    const lane = schoolLanes.find(([name]) => name.test(school))?.[laneColumn[event.level]];
    if (!lane || lanes.has(school) || (event.level === 'middle' &&
      !snapshot.config.middleSchoolNumbers?.some(number => snapshot.config.teamNumbers[number] === school))) continue;
    const group = lane <= (event.level === 'middle' ? 2 : 5) ? 0 : 1;
    const slot = {lane, school};
    lanes.set(school, {slot, group});
    groups[group].push(slot);
  }
  let unmatched = 0;
  for (const entry of entrants) {
    const lane = lanes.get(entry.school);
    if (!lane) {
      unmatched++;
    } else if (!lane.slot.entry) {
      lane.slot.entry = entry;
    } else if (event.level === 'middle' && event.discipline !== 'relay' &&
      !groups[1 - lane.group].some(slot => slot.lane === lane.slot.lane)) {
      groups[1 - lane.group].push({lane: lane.slot.lane, school: entry.school, entry});
    } else {
      unmatched++;
    }
  }
  groups.forEach(group => group.sort((a, b) => a.lane - b.lane));
  return {groups, unmatched};
}

function entrantsFor(event, registrations, snapshot) {
  const rows = registrations.filter(row => row.eventId === event.id && row.status === 'approved' &&
    eligible(snapshot, row.schoolNumber, event) && snapshot.config.teamNumbers[row.schoolNumber] === row.schoolName);
  rows.sort((a, b) => Number(a.schoolNumber) - Number(b.schoolNumber) || a.id.localeCompare(b.id));
  const fullName = row => row.prefix + row.first + ' ' + row.last;
  if (event.discipline !== 'relay') {
    return rows.map(row => ({id: row.id, members: [row.id], school: row.schoolName, names: [fullName(row)], revision: row.id}));
  }
  const teams = new Map();
  for (const row of rows) {
    if (!teams.has(row.schoolNumber)) teams.set(row.schoolNumber, []);
    teams.get(row.schoolNumber).push(row);
  }
  return [...teams.entries()].filter(([, members]) => members.length === 4)
    .map(([number, members]) => ({
      id: 'relay:' + number,
      members: members.map(row => row.id),
      school: members[0].schoolName,
      names: members.map(fullName),
      revision: members.map(row => row.id).join('|'),
    }));
}

function resolveWinners(saved, entrants) {
  return saved.winners.map(slot => slot && entrants.find(entry =>
    entry.id === slot.id && entry.revision === slot.revision && entry.school === slot.school));
}

export function athleticsAwards(snapshot, doc) {
  const awards = new Map();
  for (const event of snapshot.events) {
    const saved = doc.athleticsResults?.[event.id];
    if (event.sport !== 'athletics' || !saved?.winners) continue;
    resolveWinners(saved, entrantsFor(event, doc.registrations, snapshot)).forEach((entry, index) => {
      for (const id of entry?.members || []) awards.set(id, {place: index + 1, issuedAt: saved.savedAt});
    });
  }
  return awards;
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
  const {groups: slots, unmatched} = groupSlots(event, entrants, snapshot);
  const blocked = unmatched > 0 || slots.some(group => group.length > 5);
  const groups = ['A', 'B'].map((key, index) => ({
    ...buildRound(key, slots[index].flatMap(slot => slot.entry ? [slot.entry] : []), saved[key]),
    slots: slots[index],
  }));
  const ready = !blocked && entrants.length > 0 &&
    groups.every(group => group.order.length === group.entrants.length);
  const finalists = ready ? groups.flatMap(group => group.order.slice(0, 2)
    .map(id => group.entrants.find(entry => entry.id === id))) : [];
  const final = {
    ...buildRound('final', finalists, saved.final),
    slots: finalists.map((entry, index) => ({lane: index + 1, school: entry.school, entry})),
  };
  const winners = saved.winners ? resolveWinners(saved, entrants) : null;
  return {groups, final, ready, entrants, winners, count: entrants.length, blocked};
}

export function athleticsView(events, doc, snapshot, admin = false) {
  function viewRound(round) {
    return {
      key: round.key,
      rows: round.slots.map(({lane, school, entry}) => ({
        lane, school, registered: Boolean(entry),
        place: entry ? round.order.indexOf(entry.id) + 1 || null : null,
        ...(admin && entry ? {id: entry.id, names: entry.names} : {}),
      })),
    };
  }
  return events.filter(event => event.sport === 'athletics').map(event => {
    const race = buildRace(event, doc, snapshot);
    return {
      id: event.id, level: event.level, discipline: event.discipline, disciplineLabel: event.disciplineLabel, type: event.type,
      count: race.count, blocked: !race.winners && race.blocked, finalReady: !!race.winners || race.ready,
      ...(admin ? {
        entrants: race.entrants.map(({id, school, names}) => ({id, school, names})),
        winners: race.winners?.map(entry => entry?.id || null) ?? race.final.order,
      } : {}),
      groups: race.groups.map(viewRound), final: race.winners ? {
        key: 'final',
        rows: race.winners.map((entry, index) => ({
          lane: null, school: entry?.school, registered: !!entry, place: entry ? index + 1 : null,
        })),
      } : viewRound(race.final),
    };
  });
}

export function saveAthleticsResult(event, input, doc, snapshot) {
  if (!event || event.sport !== 'athletics') throw Error('ไม่พบรายการกรีฑา');
  const race = buildRace(event, doc, snapshot);
  if (input.round === 'winners') {
    const {order} = input;
    if (!Array.isArray(order) || order.length !== 4 ||
        new Set(order.filter(id => id !== null)).size !== order.filter(id => id !== null).length) {
      throw Error('กรุณาระบุอันดับ 1–4 โดยไม่ซ้ำกัน');
    }
    const winners = order.map(id => {
      if (id === null) return null;
      const entry = race.entrants.find(item => item.id === id);
      if (!entry) throw Error('ไม่พบรายชื่อที่ยืนยันแล้วในรายการนี้');
      return {id, revision: entry.revision, school: entry.school};
    });
    doc.athleticsResults ??= {};
    doc.athleticsResults[event.id] = {...doc.athleticsResults[event.id], winners, savedAt: new Date().toISOString()};
    return;
  }
  if (race.winners) throw Error('กรุณาโหลดหน้าบันทึกผลกรีฑาใหม่');
  const round = [...race.groups, race.final].find(item => item.key === input.round);
  if (!round || race.blocked || !round.entrants.length) throw Error('รอบนี้ยังไม่มีรายชื่อพร้อมลงผล');
  const {order} = input;
  if (!Array.isArray(order) || order.length !== round.entrants.length ||
    new Set(order).size !== order.length || !round.entrants.every(entry => order.includes(entry.id))) {
    throw Error('ระบุอันดับให้ครบทุกช่องวิ่งโดยไม่ซ้ำกัน');
  }
  doc.athleticsResults ??= {};
  doc.athleticsResults[event.id] ??= {};
  doc.athleticsResults[event.id][round.key] = {revision: round.revision, order};
}
