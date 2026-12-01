import {createSchedule, entriesForEvent, scheduleParticipants} from './schedule.js';
import {jointTeamFor, sportTeamNumbers} from './team-numbering.js';
import {createGroupDraw} from './group-draw.js';
import {
  groupDrawPlans, check, scoreMatch_, scored_, managed_, eventKey_, competition_, numberedRoster_,
  validateTeamName_, checkDependencies_, TEAM_NUMBERS, COLUMNS, FIELDS, slots_,
} from './rules.js';

const importId = '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};

async function rpc(name, body) {
  const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const response = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', apikey: secret},
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    console.error('Sports database request failed', name, response.status);
    throw new Error('ติดต่อฐานข้อมูลการแข่งขันไม่ได้ กรุณาลองอีกครั้ง');
  }
  return response.json();
}

async function authorized(key, hash) {
  if (typeof key !== 'string' || !key || key.length > 256) return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  const actual = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  let difference = actual.length ^ hash.length;
  for (let i = 0; i < actual.length; i++) difference |= actual.charCodeAt(i) ^ hash.charCodeAt(i);
  return difference === 0;
}

function roster(config) {
  const keys = new Set([...Object.keys(config.roster || {}), ...Object.keys(config.groupDraw?.assignments || {})]);
  return new Map([...keys].map(key => [key, {tieOrder: config.roster?.[key] || '', numbers: config.groupDraw?.assignments?.[key]}]));
}

function output(snapshot, canEdit) {
  const {config, matches, version} = snapshot;
  const draw = numberedRoster_(matches, roster(config), config.teamNumbers, config.middleSchoolNumbers, config.jointTeams, config.scheduleTeams);
  const competition = competition_(matches.filter(match => canEdit || match.published), draw, canEdit);
  return {...competition, fields: FIELDS, schools: config.schools, settings: config.settings,
    simulationInfo: config.scoreSimulation?.active ? {active: true, startedAt: config.scoreSimulation.startedAt, stage: config.scoreSimulation.stage} : null,
    schoolLogos: config.schoolLogos, canEdit, formatVersion: 7, version, middleSchoolsConfigured: config.middleSchoolNumbers?.length === 4,
    groupDrawInfo: config.groupDraw ? {seed: config.groupDraw.seed, createdAt: config.groupDraw.createdAt, events: config.groupDraw.events, after: config.groupDraw.after} : null,
    ...(canEdit ? {teamNumbers: config.teamNumbers, middleSchoolNumbers: config.middleSchoolNumbers || [], groupDraw: config.groupDraw || null, jointTeams: config.jointTeams || {}, events: snapshot.events, confirmedTeams: config.confirmedTeams || {}, scheduleTeams: config.scheduleTeams || {}} : {})};
}

function saveMatch(snapshot, input) {
  if (!input || typeof input !== 'object') throw new Error('ข้อมูลคู่แข่งขันไม่ถูกต้อง');
  const before = snapshot.matches;
  const prior = before.find(match => match.id === input.id);
  if (input.id && !prior) throw new Error('ไม่พบคู่แข่งขัน');
  const match = Object.fromEntries(COLUMNS.map(name => [name, input[name]]));
  match.tieWinner = input.tieWinner || '';
  match.day = Number(input.day);
  match.durationMinutes = prior?.durationMinutes;
  if (['id','start','sport','level','type','field','home','away','stage','group'].some(name => typeof match[name] !== 'string') ||
      typeof match.published !== 'boolean') throw new Error('ข้อมูลคู่แข่งขันไม่ถูกต้อง');
  if (prior && managed_(prior) && ['sport','level','type','stage','group','home','away'].some(name => match[name] !== prior[name])) {
    throw new Error('แก้ชื่อโรงเรียนจากเมนูกำหนดเลขทีมโรงเรียน');
  }
  scoreMatch_(match, input, prior);
  if ((match.homeScore === '') !== (match.awayScore === '') ||
      [match.homeScore, match.awayScore].some(score => score !== '' && !(Number.isInteger(score) && score >= 0 && score <= 999))) {
    throw new Error('กรอกคะแนนทั้งสองทีมเป็นจำนวนเต็ม 0–999');
  }
  const tied = scored_(match) && match.homeScore === match.awayScore && ['semi','third','final'].includes(match.stage);
  if (tied && !['home','away'].includes(match.tieWinner)) throw new Error('เลือกผู้ชนะจากการตัดสิน');
  if (!tied) match.tieWinner = '';
  const scheduleChanged = !prior || ['day','start','sport','level','type','field','stage','group','home','away'].some(name => match[name] !== prior[name]);
  match.id ||= crypto.randomUUID();
  const event = snapshot.events.find(event => event.sport === match.sport && event.level === match.level && event.type === match.type);
  if (!event) throw new Error('ไม่มีรายการกีฬารุ่นนี้ในตาราง');
  match.eventId = event.id;
  const after = prior ? before.map(row => row.id === match.id ? match : row) : [...before, match];
  const draw = roster(snapshot.config);
  const oldDraw = numberedRoster_(before, draw, snapshot.config.teamNumbers, snapshot.config.middleSchoolNumbers, snapshot.config.jointTeams, snapshot.config.scheduleTeams);
  const nextDraw = numberedRoster_(after, draw, snapshot.config.teamNumbers, snapshot.config.middleSchoolNumbers, snapshot.config.jointTeams, snapshot.config.scheduleTeams);
  if (scheduleChanged) {
    const error = check(match, after, FIELDS, snapshot.config.settings, scheduleParticipants(after,nextDraw,snapshot.config));
    if (error) throw new Error(error);
  }
  const derived = competition_(after, nextDraw, true).matches.find(row => row.id === match.id);
  if (scored_(match) && !derived.ready) throw new Error('กรอกชื่อทีมและรอผลรอบก่อนหน้าให้ครบก่อนบันทึกผล');
  checkDependencies_(before, after, oldDraw, nextDraw);
  snapshot.matches = after;
  return match.id;
}

function saveNumbers(snapshot, input) {
  const config = snapshot.config;
  if (TEAM_NUMBERS.some(number => (config.teamNumbers[number] || '') !== input?.previous?.[number])) {
    throw new Error('ทะเบียนเลขทีมมีการแก้ไขแล้ว กรุณาโหลดข้อมูลใหม่');
  }
  const next = Object.fromEntries(TEAM_NUMBERS.map(number => [number, validateTeamName_(input.teams?.[number])]));
  const names = Object.values(next).filter(Boolean);
  if (new Set(names).size !== names.length) throw new Error('ชื่อโรงเรียนต้องไม่ซ้ำกัน');
  if (Object.keys(config.scheduleTeams || {}).length && TEAM_NUMBERS.some(number => config.teamNumbers[number] && next[number] !== config.teamNumbers[number])) {
    throw new Error('มีโปรแกรมที่สร้างจากทีมที่ยืนยันแล้ว จึงเปลี่ยนเลขจับสลากของโรงเรียนเดิมไม่ได้');
  }
  const draw = roster(config);
  const selected = (config.middleSchoolNumbers || []).map(number => TEAM_NUMBERS.find(nextNumber => next[nextNumber] === config.teamNumbers[number])).filter(Boolean);
  const nextMiddle = selected.length === 4 ? selected : [];
  const remap = number => TEAM_NUMBERS.find(key => next[key] === config.teamNumbers[number]);
  const nextJoint = Object.fromEntries(Object.entries(config.jointTeams || {}).map(([event, joint]) => {
    if (!joint) return [event, null];
    const members = joint.members.map(remap);
    if (members.some(number => !number)) throw new Error('โรงเรียนยังอยู่ในทีมร่วม กรุณาตรวจการตั้งค่าทีมร่วมก่อน');
    return [event, {...joint, members, coordinator: remap(joint.coordinator)}];
  }));
  checkDependencies_(snapshot.matches, snapshot.matches,
    numberedRoster_(snapshot.matches, draw, config.teamNumbers, config.middleSchoolNumbers, config.jointTeams, config.scheduleTeams), numberedRoster_(snapshot.matches, draw, next, nextMiddle, nextJoint, config.scheduleTeams));
  const logos = {...config.schoolLogos};
  for (const number of TEAM_NUMBERS) {
    const name = next[number];
    const raw = input.logos?.[number] ?? config.schoolLogos[name] ?? '';
    if (!name) continue;
    if (!raw) {
      if (name === config.teamNumbers[number]) delete logos[name];
      continue;
    }
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || raw.length > 1500) throw new Error('ใช้ลิงก์โลโก้ HTTPS ที่เปิดดูได้โดยตรง');
    logos[name] = url.href;
  }
  for (const event of snapshot.events) {
    const key=eventKey_(event), selected=config.confirmedTeams?.[key];
    if (!selected?.length) continue;
    const chosen=state=>entriesForEvent(state,event).filter(entry=>selected.includes(entry.number));
    if(JSON.stringify(chosen(config))!==JSON.stringify(chosen({...config,teamNumbers:next,middleSchoolNumbers:nextMiddle,jointTeams:nextJoint}))) delete config.confirmedTeams[key];
  }
  config.teamNumbers = next;
  config.jointTeams = nextJoint;
  config.middleSchoolNumbers = nextMiddle;
  config.schoolLogos = logos;
  return true;
}

function saveDraw(snapshot, input) {
  const oldRoster = roster(snapshot.config);
  const draw = output(snapshot, true).draws.find(draw => draw.key === input?.key);
  if (!draw) throw new Error('ไม่พบรายการจับสลาก');
  const order = String(input.tieOrder || '').toUpperCase().split(/[\s,]+/).filter(Boolean);
  if (!order.every(slot => draw.slots.includes(slot)) || new Set(order).size !== order.length) {
    throw new Error('กรอกรหัสทีมตัดสินอันดับให้ถูกต้องและไม่ซ้ำ');
  }
  snapshot.config.roster[draw.key] = order.join(',');
  checkDependencies_(snapshot.matches, snapshot.matches,
    numberedRoster_(snapshot.matches, oldRoster, snapshot.config.teamNumbers, snapshot.config.middleSchoolNumbers, snapshot.config.jointTeams, snapshot.config.scheduleTeams),
    numberedRoster_(snapshot.matches, roster(snapshot.config), snapshot.config.teamNumbers, snapshot.config.middleSchoolNumbers, snapshot.config.jointTeams, snapshot.config.scheduleTeams));
  return true;
}

function saveMiddleSchools(snapshot, input) {
  const numbers = input?.numbers;
  if (!Array.isArray(numbers) || numbers.length !== 4 || new Set(numbers).size !== 4 ||
      numbers.some(number => !TEAM_NUMBERS.includes(number) || !snapshot.config.teamNumbers[number])) {
    throw new Error('เลือกโรงเรียนขยายโอกาสให้ครบ 4 โรงเรียนและไม่ซ้ำกัน');
  }
  if (Object.keys(snapshot.config.scheduleTeams || {}).some(key => key.split(':')[1]==='middle') && numbers.join(',') !== snapshot.config.middleSchoolNumbers.join(',')) throw new Error('มีโปรแกรมแข่งขันมัธยมแล้ว จึงเปลี่ยนลำดับโรงเรียนมัธยมไม่ได้');
  const configured = snapshot.config.jointTeams || {};
  if (Object.entries(configured).some(([key, joint]) => key.split(':')[1] === 'middle' && joint?.members.some(number => !numbers.includes(number)))) {
    throw new Error('โรงเรียนยังอยู่ในทีมร่วมระดับมัธยม');
  }
  const draw = roster(snapshot.config);
  checkDependencies_(snapshot.matches, snapshot.matches,
    numberedRoster_(snapshot.matches, draw, snapshot.config.teamNumbers, snapshot.config.middleSchoolNumbers, snapshot.config.jointTeams, snapshot.config.scheduleTeams),
    numberedRoster_(snapshot.matches, draw, snapshot.config.teamNumbers, numbers, snapshot.config.jointTeams, snapshot.config.scheduleTeams));
  if ((snapshot.config.middleSchoolNumbers || []).join(',') !== numbers.join(',')) {
    for (const key of Object.keys(snapshot.config.confirmedTeams || {})) if (key.split(':')[1]==='middle') delete snapshot.config.confirmedTeams[key];
  }
  snapshot.config.middleSchoolNumbers = [...numbers];
  return true;
}

async function saveJointTeam(snapshot, input) {
  const {config, matches} = snapshot;
  const key = input?.eventKey;
  const games = matches.filter(match => eventKey_(match) === key);
  const event = snapshot.events.find(event => eventKey_(event) === key);
  if (!event) throw new Error('ไม่พบรายการแข่งขัน');
  const pool = event.level === 'middle' ? config.middleSchoolNumbers || [] : TEAM_NUMBERS;
  const members = input.members;
  if (!Array.isArray(members) || members.length === 1 || members.length > pool.length ||
      new Set(members).size !== members.length ||
      members.some(number => !pool.includes(number) || !config.teamNumbers[number])) {
    throw new Error('เลือกโรงเรียนสมาชิกที่มีสิทธิ์อย่างน้อยสองแห่ง หรือเว้นว่างเพื่อแยกทีม');
  }
  if (members.length && !members.includes(input.coordinator)) throw new Error('เลือกผู้ประสานงานจากโรงเรียนสมาชิก');
  const name = validateTeamName_(String(input.name || '').trim());
  const joint = members.length ? {members:pool.filter(number => members.includes(number)), coordinator:input.coordinator, name} : null;
  const previous = jointTeamFor(config.teamNumbers, key, config.jointTeams);
  if (JSON.stringify(previous) === JSON.stringify(joint)) return true;
  const next = {...config.jointTeams, [key]:joint};
  const entries = sportTeamNumbers(config.teamNumbers, key, next, pool);
  if (games.length && entries.length !== slots_(games).length) throw new Error('จำนวนทีมต้องตรงกับช่องตารางของรายการนี้ (' + slots_(games).length + ' ทีม)');
  const names = entries.map(entry => entry.school).filter(Boolean);
  if (new Set(names).size !== names.length) throw new Error('ชื่อทีมร่วมซ้ำกับชื่อโรงเรียนในรายการ');
  if (games.some(scored_)) throw new Error('รายการนี้มีผลการแข่งขันแล้ว กรุณาล้างผลที่เกี่ยวข้องก่อนเปลี่ยนทีมร่วม');
  const enrollment = await rpc('sports_naklang3_entries_read', {p_import_id: importId});
  const eventId = event.id;
  if (enrollment.document?.registrations?.some(row => row.eventId === eventId)) {
    throw new Error('รายการนี้มีใบสมัครแล้ว กรุณาจัดการใบสมัครก่อนเปลี่ยนทีมร่วม');
  }
  config.jointTeams = next;
  if (config.confirmedTeams) delete config.confirmedTeams[key];
  if (config.groupDraw?.assignments && Object.hasOwn(config.groupDraw.assignments,key)) {
    delete config.groupDraw.assignments[key];
    if (!Object.keys(config.groupDraw.assignments).length) delete config.groupDraw;
    else config.groupDraw.events=Object.keys(config.groupDraw.assignments).length;
  }
  if (config.roster) delete config.roster[key];
  return true;
}

function saveConfirmedTeams(snapshot, selection) {
  const key=selection?.eventKey;
  const event=snapshot.events.find(event=>eventKey_(event)===key);
  if (!event) throw Error('ไม่พบรายการแข่งขัน');
  if (snapshot.matches.some(row=>eventKey_(row)===key)) throw Error('รายการนี้มีโปรแกรมแข่งแล้ว');
  const available=entriesForEvent(snapshot.config,event).map(entry=>entry.number);
  const numbers=selection.numbers;
  if (!Array.isArray(numbers)||new Set(numbers).size!==numbers.length||numbers.some(number=>!available.includes(number))) {
    throw Error('เลือกเฉพาะทีมที่มีเลขจับสลากและมีสิทธิ์ลงแข่งรายการนี้');
  }
  const minimum=event.level==='middle'?2:6;
  if (numbers.length && numbers.length<minimum) throw Error('รายการนี้ต้องมีอย่างน้อย '+minimum+' ทีม');
  snapshot.config.confirmedTeams??={};
  if (numbers.length) snapshot.config.confirmedTeams[key]=available.filter(number=>numbers.includes(number));
  else delete snapshot.config.confirmedTeams[key];
  return true;
}

function randomizeGroups(snapshot) {
  const plans = groupDrawPlans(snapshot.matches, snapshot.config.teamNumbers, snapshot.config.jointTeams, snapshot.config.scheduleTeams);
  const keys = new Set(plans.map(plan => plan.key));
  if (snapshot.matches.some(match => keys.has(eventKey_(match)) && scored_(match))) {
    throw new Error('มีผลการแข่งขันในรายการแบ่งสายแล้ว กรุณาล้างผลก่อนสุ่มสายใหม่');
  }
  const result = createGroupDraw(plans, crypto.randomUUID(), snapshot.config.groupDraw?.assignments || {});
  result.createdAt = new Date().toISOString();
  const nextConfig={...snapshot.config,groupDraw:result};
  const nextDraw=numberedRoster_(snapshot.matches,roster(nextConfig),nextConfig.teamNumbers,nextConfig.middleSchoolNumbers,nextConfig.jointTeams,nextConfig.scheduleTeams);
  const participants=scheduleParticipants(snapshot.matches,nextDraw,nextConfig);
  for (const match of snapshot.matches) {
    const error=check(match,snapshot.matches,FIELDS,nextConfig.settings,participants);
    if(error)throw new Error('ผลสุ่มสายรอบนี้ทำให้คิวชนหรือพักไม่ครบ: '+error);
  }
  snapshot.config.groupDraw = result;
  for (const key of keys) delete snapshot.config.roster[key];
  return {seed: result.seed, before: result.before, after: result.after};
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (request.method !== 'POST') return Response.json({error: 'ใช้ POST สำหรับระบบการแข่งขัน'}, {status: 405, headers: cors});
  try {
    const body = await request.text();
    if (body.length > 32768) throw new Error('ข้อมูลคำขอมีขนาดใหญ่เกินไป');
    const message = JSON.parse(body);
    if (!['read','save','saveDraw','saveTeamNumbers','saveMiddleSchools','saveJointTeam','randomizeGroups','saveConfirmedTeams','generateSchedule'].includes(message.action)) throw new Error('คำสั่งไม่ถูกต้อง');
    const snapshot = await rpc('sports_naklang3_snapshot', {p_import_id: importId});
    const canEdit = await authorized(message.key, snapshot.admin_key_hash);
    if (message.action === 'read') {
      if (message.key && !canEdit) throw new Error('รหัสผู้จัดไม่ถูกต้อง');
      return Response.json({value: output(snapshot, canEdit)}, {headers: cors});
    }
    if (!canEdit) return Response.json({error: 'ต้องใช้รหัสผู้จัดที่ถูกต้อง'}, {status: 401, headers: cors});
    if (message.expectedVersion !== snapshot.version) throw new Error('ข้อมูลมีการเปลี่ยนแปลง กรุณาโหลดข้อมูลใหม่ก่อนบันทึก');
    let value;
    if (message.action === 'save') value = saveMatch(snapshot, message.match);
    if (message.action === 'saveDraw') value = saveDraw(snapshot, message.draw);
    if (message.action === 'saveTeamNumbers') value = saveNumbers(snapshot, message.teams);
    if (message.action === 'saveMiddleSchools') value = saveMiddleSchools(snapshot, message.middleSchools);
    if (message.action === 'saveJointTeam') value = await saveJointTeam(snapshot, message.jointTeam);
    if (message.action === 'saveConfirmedTeams') value=saveConfirmedTeams(snapshot,message.selection);
    if (message.action === 'generateSchedule') {
      const draft=createSchedule(snapshot,roster(snapshot.config));
      snapshot.matches=draft.matches;
      snapshot.config.scheduleTeams=draft.scheduleTeams;
      value={created:draft.created};
    }
    if (message.action === 'randomizeGroups') value = randomizeGroups(snapshot);
    const resolved = output(snapshot, true);
    const teams = (snapshot.teams || []).map(team => {
      const event = snapshot.events.find(event => event.id === team.event_id);
      const draw = resolved.draws.find(draw => draw.key === eventKey_(event));
      const slot = team.id.slice(team.event_id.length + 1);
      const school = draw?.teams[slot] || '';
      return {id: team.id, school_name: school || null, logo_url: snapshot.config.schoolLogos[school] || null};
    });
    const saved = await rpc('sports_naklang3_commit', {p_import_id: importId, p_version: snapshot.version,
      p_config: snapshot.config, p_matches: snapshot.matches, p_teams: teams});
    if (!saved) throw new Error('มีผู้จัดบันทึกข้อมูลพร้อมกัน กรุณาโหลดข้อมูลใหม่ก่อนบันทึก');
    return Response.json({value}, {headers: cors});
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : 'ไม่สามารถบันทึกข้อมูลได้'}, {status: 400, headers: cors});
  }
});

