import {entriesRequest} from './entries-api.js';
import {escapeHtml as esc, registrationEventLabel} from './sports-data.js?v=20261217-athletics';

function roundMarkup(round, heading, admin, final = false) {
  const qualifierNote = final ? '' : '<p class="athletics-advance">อันดับ 1–2 เข้ารอบชิง</p>';
  const available = round.rows.filter(row => row.registered).length;
  const editable = admin && available > 0;
  const rows = [...round.rows, ...Array(Math.max(0, (final ? 4 : 5) - round.rows.length)).fill(null)];
  return '<section class="athletics-round' + (final ? ' athletics-final' : '') + '"><h2>' + heading + '</h2>' + qualifierNote +
    (editable ? '<form data-athletics-round="' + esc(round.key) + '">' : '') +
    '<table><thead><tr><th scope="col">ลู่</th><th scope="col">โรงเรียน</th><th scope="col">อันดับ</th></tr></thead><tbody>' +
    rows.map((row, index) => '<tr' + (row?.place && row.place <= 2 && !final ? ' data-qualified' : '') + '><td>' +
      (row?.lane || '—') + '</td><td>' + esc(row?.school || '—') +
      (row?.names ? '<small>' + row.names.map(esc).join(' · ') + '</small>' :
        row && !row.registered ? '<small>รอยืนยันรายชื่อ</small>' : '') +
      '</td><td>' + (editable && row?.registered ? '<input type="number" name="lane-' + index + '" min="1" max="' +
        available + '" step="1" required aria-label="อันดับลู่ ' + row.lane + '" value="' +
        (row.place || '') + '">' : (row?.place || '—')) + '</td></tr>').join('') +
    '</tbody></table>' + (editable ? '<button>บันทึกอันดับ</button></form>' : '') + '</section>';
}

export function createAthleticsView() {
  let root;
  let key = '';
  let selected = '';
  let division;
  let data;
  let pending = false;
  let generation = 0;

  function note(message, error = false) {
    const status = root?.querySelector('[data-athletics-status]');
    if (!status) return;
    status.textContent = message;
    status.toggleAttribute('data-error', error);
  }

  function render() {
    if (!root) return;
    const events = (data?.events || []).filter(event =>
      !division || (event.level === division.level && event.type === division.type));
    const race = events.find(event => event.id === selected) || events[0];
    selected = race?.id || selected;
    const admin = data?.role === 'admin';
    root.innerHTML = '<section class="athletics-page"><p class="athletics-date"><strong>25 ธันวาคม 2569 · 08:00–11:00 น.</strong></p>' +
      '<div class="athletics-controls"><label>รายการแข่งขัน<select data-athletics-event' + (race ? '' : ' disabled') + '>' +
      events.map(event => '<option value="' + esc(event.id) + '"' + (event.id === selected ? ' selected' : '') +
        '>' + esc(registrationEventLabel(event)) + '</option>').join('') + '</select></label>' +
      '<button type="button" data-athletics-reload>โหลดข้อมูลใหม่</button></div>' +
      '<p data-athletics-status role="status"></p>' + (race ?
        (race.blocked ? '<p>ผู้จัดต้องตรวจสอบรายชื่อที่ยังจัดลู่ไม่ได้ก่อนบันทึกผล</p>' : '') +
        '<div class="athletics-bracket-scroll" tabindex="0" role="region" aria-label="ผังกรีฑา สาย A และ B ส่งอันดับ 1–2 เข้ารอบชิง">' +
        '<div class="athletics-bracket"><h2 class="athletics-heat-heading">รอบคัดเลือก</h2>' +
        race.groups.map(group => '<div class="athletics-heat">' +
          roundMarkup(group, 'สาย ' + esc(group.key), admin && !race.blocked) + '</div>' +
          '<span class="athletics-connector" aria-hidden="true"></span>').join('') +
        '<div class="athletics-championship">' +
        roundMarkup(race.final, 'รอบชิงอันดับ 1–4', admin && !race.blocked, true) + '</div></div></div>'
        : '<p>' + (data ? 'ยังไม่พบรายการแข่งขัน' : 'กำลังโหลดรายการกรีฑา…') + '</p>') + '</section>';
  }

  async function refresh({quiet = false} = {}) {
    if (!root || pending) return;
    const request = generation;
    pending = true;
    try {
      const next = await entriesRequest('athletics', {key});
      if (request !== generation) return;
      if (!quiet || JSON.stringify(data) !== JSON.stringify(next)) {
        data = next;
        render();
      }
    } catch (error) {
      if (request === generation && !quiet) note(error.message, true);
    } finally {
      if (request === generation) pending = false;
    }
  }

  function onChange(event) {
    if (!event.target.matches('[data-athletics-event]')) return;
    selected = event.target.value;
    render();
    root.querySelector('[data-athletics-event]')?.focus();
  }

  function onClick(event) {
    if (event.target.closest('[data-athletics-reload]')) refresh();
  }

  async function onSubmit(event) {
    const form = event.target.closest('[data-athletics-round]');
    if (!form) return;
    event.preventDefault();
    if (pending || data?.role !== 'admin') return;
    const race = data.events.find(item => item.id === selected);
    const round = [...race.groups, race.final].find(item => item.key === form.dataset.athleticsRound);
    const ranks = round.rows.flatMap((row, index) => row.registered ?
      [{id: row.id, rank: form.elements['lane-' + index].valueAsNumber}] : []);
    if (new Set(ranks.map(row => row.rank)).size !== ranks.length) {
      note('อันดับในรอบเดียวกันต้องไม่ซ้ำกัน', true);
      return;
    }
    const save = form.querySelector('button');
    const request = generation;
    pending = save.disabled = true;
    try {
      const order = ranks.sort((a, b) => a.rank - b.rank).map(row => row.id);
      const next = await entriesRequest('saveAthleticsResult', {key, version: data.version, eventId: race.id, round: round.key, order});
      if (request !== generation) return;
      data = next;
      render();
      note('บันทึกผลแล้ว');
    } catch (error) {
      if (request === generation) note(error.message, true);
    } finally {
      if (request === generation) pending = false;
      save.disabled = false;
    }
  }

  function close() {
    generation++;
    pending = false;
    root?.removeEventListener('change', onChange);
    root?.removeEventListener('click', onClick);
    root?.removeEventListener('submit', onSubmit);
    root?.replaceChildren();
    root = undefined;
    key = '';
    data = undefined;
  }

  function open(container, organizerKey = '', selection) {
    if (container === root && organizerKey === key) return;
    close();
    root = container;
    key = organizerKey;
    division = selection;
    root.addEventListener('change', onChange);
    root.addEventListener('click', onClick);
    root.addEventListener('submit', onSubmit);
    render();
    refresh();
  }

  return {open, close, refresh};
}
