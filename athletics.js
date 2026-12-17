import {entriesRequest} from './entries-api.js';
import {escapeHtml as esc, registrationEventLabel} from './sports-data.js?v=20261217-athletics';

const byId = id => document.getElementById(id);
const select = byId('discipline');
const status = byId('status');
const login = byId('login');
let data = {events: []};
let key = '';
let busy = false;

function note(message, error = false) {
  status.textContent = message;
  status.toggleAttribute('data-error', error);
}

function roundMarkup(round, size, heading, final = false) {
  const admin = data.role === 'admin' && round.rows.length > 0;
  const rows = Array.from({length: size}, (_, index) => round.rows[index]);
  return '<section class="round' + (final ? ' final' : '') + '"><h2>' + heading + '</h2>' +
    (admin ? '<form data-round="' + esc(round.key) + '">' : '') +
    '<table><thead><tr><th scope="col">ช่องวิ่ง</th><th scope="col">โรงเรียน</th><th scope="col">อันดับ</th></tr></thead><tbody>' +
    rows.map((row, index) => '<tr' + (row?.place && row.place <= 2 && !final ? ' data-qualified' : '') + '><td>' +
      (index + 1) + '</td><td>' + esc(row?.school || '—') +
      (row?.names ? '<small>' + row.names.map(esc).join(' · ') + '</small>' : '') +
      '</td><td>' + (admin && row ? '<input type="number" name="lane-' + index + '" min="1" max="' +
        round.rows.length + '" step="1" required aria-label="อันดับช่องวิ่ง ' + (index + 1) + '" value="' +
        (row.place || '') + '">' : (row?.place || '—')) + '</td></tr>').join('') +
    '</tbody></table>' + (admin ? '<button>บันทึกอันดับ</button></form>' : '') + '</section>';
}

function render() {
  const selected = select.value;
  select.replaceChildren(...data.events.map(event => new Option(registrationEventLabel(event), event.id)));
  if (data.events.some(event => event.id === selected)) select.value = selected;
  else if (data.events.some(event => event.id === location.hash.slice(1))) select.value = location.hash.slice(1);
  select.disabled = data.events.length === 0;
  const event = data.events.find(item => item.id === select.value);
  const race = byId('race');
  if (!event) {
    race.textContent = 'ยังไม่พบรายการแข่งขัน';
  } else if (event.overCapacity) {
    race.textContent = 'รายการนี้มีผู้ผ่านการตรวจรายชื่อ ' + event.count + ' ราย เกิน 10 ช่องวิ่ง ให้ผู้จัดตรวจจำนวนผู้เข้าแข่งขันก่อนลงผล';
  } else {
    const relay = event.discipline === 'relay';
    race.innerHTML = '<p>' + (event.count ? 'ผ่านการตรวจรายชื่อ ' + event.count + (relay ? ' ทีม' : ' คน') :
      'รอรายชื่อที่ผู้จัดตรวจแล้ว') + '</p><div class="heats">' +
      event.groups.map(group => roundMarkup(group, 5, 'สาย ' + group.key)).join('') + '</div>' +
      (event.finalReady ? '' : '<p>รอผลรอบคัดเลือกเพื่อระบุผู้เข้ารอบชิง</p>') +
      roundMarkup(event.final, 4, 'รอบชิงอันดับ 1–4', true);
  }
  login.hidden = data.role === 'admin';
  byId('logout').hidden = !login.hidden;
}

async function refresh(nextKey = key, silent = false) {
  if (busy) return;
  busy = true;
  try {
    data = await entriesRequest('athletics', {key: nextKey});
    key = nextKey;
    render();
    if (!silent) note('');
  } catch (error) {
    if (!silent) note(error.message, true);
  } finally {
    busy = false;
  }
}

select.addEventListener('change', () => {
  history.replaceState(null, '', '#' + select.value);
  render();
});
login.addEventListener('submit', async event => {
  event.preventDefault();
  const input = byId('organizer-key');
  await refresh(input.value);
  input.value = '';
});
byId('logout').addEventListener('click', () => {
  if (busy) return;
  key = '';
  data = {events: []};
  render();
  refresh();
});
byId('reload-athletics').addEventListener('click', () => refresh());
byId('race').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || data.role !== 'admin') return;
  const form = event.target;
  const race = data.events.find(item => item.id === select.value);
  const round = [...race.groups, race.final].find(item => item.key === form.dataset.round);
  const ranks = round.rows.map((row, index) => ({id: row.id, rank: form.elements['lane-' + index].valueAsNumber}));
  if (new Set(ranks.map(row => row.rank)).size !== ranks.length) {
    note('อันดับในรอบเดียวกันต้องไม่ซ้ำกัน', true);
    return;
  }
  const save = form.querySelector('button');
  busy = save.disabled = true;
  try {
    const order = ranks.sort((a, b) => a.rank - b.rank).map(row => row.id);
    data = await entriesRequest('saveAthleticsResult', {key, version: data.version, eventId: race.id, round: round.key, order});
    render();
    note('บันทึกผลแล้ว');
  } catch (error) {
    note(error.message, true);
  } finally {
    busy = save.disabled = false;
  }
});

if (new URLSearchParams(location.search).has('manage')) byId('organizer').open = true;
refresh();
setInterval(() => {if (!key && !document.hidden) refresh('', true);}, 25000);
