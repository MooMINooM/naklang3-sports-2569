import {entriesRequest} from './entries-api.js';
import {escapeHtml as esc, registrationEventLabel} from './sports-data.js?v=20261217-athletics';

function roundMarkup(round, heading, final = false) {
  const qualifierNote = final ? '' : '<p class="athletics-advance">อันดับ 1–2 เข้ารอบชิง</p>';
  const rows = [...round.rows, ...Array(Math.max(0, (final ? 4 : 5) - round.rows.length)).fill(null)];
  return '<section class="athletics-round' + (final ? ' athletics-final' : '') + '"><h2>' + heading + '</h2>' + qualifierNote +
    '<table><thead><tr><th scope="col">ลู่</th><th scope="col">โรงเรียน</th><th scope="col">อันดับ</th></tr></thead><tbody>' +
    rows.map((row, index) => '<tr' + (row?.place && row.place <= 2 && !final ? ' data-qualified' : '') + '><td>' +
      (row?.lane || '—') + '</td><td>' + esc(row?.school || '—') +
      (row && !row.registered && !final ? '<small>รอยืนยันรายชื่อ</small>' : '') +
      '</td><td>' + (row?.place || '—') + '</td></tr>').join('') +
    '</tbody></table></section>';
}

function athleteCell(race, school, place, id) {
  const choices = race.entrants.filter(entry => entry.school === school);
  if (!choices.length) return '—';
  if (choices.length === 1) {
    const entry = choices[0];
    return '<input type="hidden" name="winner-' + place + '" value="' + esc(entry.id) + '">' +
      entry.names.map(esc).join('<br>');
  }
  return '<select data-native name="winner-' + place + '" required aria-label="นักกีฬาอันดับ ' + place +
    '"><option value="">เลือกนักกีฬา</option>' + choices.map(entry =>
      '<option value="' + esc(entry.id) + '"' + (entry.id === id ? ' selected' : '') + '>' +
      esc(entry.names[0]) + '</option>').join('') + '</select>';
}

function winnerTable(race) {
  if (!race.entrants) return '<p>กรุณาโหลดข้อมูลกรีฑาใหม่</p>';
  const schools = [...new Set(race.entrants.map(entry => entry.school))];
  if (!schools.length) return '<p>ยังไม่มีรายชื่อที่ยืนยันแล้วในรายการนี้</p>';
  return '<form data-athletics-round="winners"><h2>ผลการแข่งขัน · ' + esc(registrationEventLabel(race)) +
    '</h2><p>เลือกโรงเรียนตามอันดับ เว้นว่างได้เฉพาะอันดับที่ยังไม่มีผล อันดับ 1–4 ได้ใบรางวัล นักกีฬาที่ได้รับการยืนยันรายชื่อคนอื่นในรายการนี้ได้ใบเข้าร่วม</p>' +
    '<div class="winner-scroll"><table class="winner-table"><thead><tr><th>อันดับ</th><th>โรงเรียน</th><th>นักกีฬา' +
    (race.discipline === 'relay' ? ' (ทั้ง 4 คน)' : '') + '</th></tr></thead><tbody>' +
    [1, 2, 3, 4].map(place => {
      const id = race.winners[place - 1];
      const school = race.entrants.find(entry => entry.id === id)?.school;
      return '<tr><th scope="row">' + place + '</th><td><select data-native data-place="' + place +
        '" aria-label="โรงเรียนอันดับ ' + place + '"><option value="">เลือกโรงเรียน</option>' +
        schools.map(name => '<option' + (school === name ? ' selected' : '') + '>' + esc(name) + '</option>').join('') +
        '</select></td><td data-athlete>' + athleteCell(race, school, place, id) + '</td></tr>';
    }).join('') + '</tbody></table></div><button>บันทึกผลกรีฑา</button></form>';
}

export function createAthleticsView(onSaved) {
  let root;
  let key = '';
  let selected = '';
  let division;
  let data;
  let pending = false;
  let dirty = false;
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
    dirty = false;
    root.innerHTML = '<section class="athletics-page"><p class="athletics-date"><strong>25 ธันวาคม 2569 · 08:00–11:00 น.</strong></p>' +
      '<div class="athletics-controls"><label>รายการแข่งขัน<select data-athletics-event' + (race ? '' : ' disabled') + '>' +
      events.map(event => '<option value="' + esc(event.id) + '"' + (event.id === selected ? ' selected' : '') +
        '>' + esc(registrationEventLabel(event)) + '</option>').join('') + '</select></label>' +
      '<button type="button" data-athletics-reload>โหลดข้อมูลใหม่</button></div>' +
      '<p data-athletics-status role="status"></p>' + (race ? admin ? winnerTable(race) :
        (race.blocked ? '<p>ผู้จัดต้องตรวจสอบรายชื่อที่ยังจัดลู่ไม่ได้ก่อนบันทึกผล</p>' : '') +
        '<div class="athletics-bracket-scroll" tabindex="0" role="region" aria-label="ผังกรีฑา สาย A และ B ส่งอันดับ 1–2 เข้ารอบชิง">' +
        '<div class="athletics-bracket"><h2 class="athletics-heat-heading">รอบคัดเลือก</h2>' +
        race.groups.map(group => '<div class="athletics-heat">' +
          roundMarkup(group, 'สาย ' + esc(group.key)) + '</div>' +
          '<span class="athletics-connector" aria-hidden="true"></span>').join('') +
        '<div class="athletics-championship">' +
        roundMarkup(race.final, 'รอบชิงอันดับ 1–4', true) + '</div></div></div>'
        : '<p>' + (data ? 'ยังไม่พบรายการแข่งขัน' : 'กำลังโหลดรายการกรีฑา…') + '</p>') + '</section>';
  }

  async function refresh({quiet = false} = {}) {
    if (!root || pending) return;
    const request = generation;
    pending = true;
    if (key) root.inert = true;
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
      if (request === generation) { pending = false; root.inert = false; }
    }
  }

  function onChange(event) {
    const place = event.target.dataset.place;
    if (place && data?.role === 'admin') {
      const race = data.events.find(item => item.id === selected);
      event.target.closest('tr').querySelector('[data-athlete]').innerHTML = athleteCell(race, event.target.value, place);
    }
    if (event.target.closest('[data-athletics-round]')) {
      dirty = true;
      note('ยังไม่ได้บันทึกการเปลี่ยนแปลง');
    }
    if (!event.target.matches('[data-athletics-event]')) return;
    if (dirty && !confirm('เปลี่ยนรายการโดยไม่บันทึกผลที่แก้ไขหรือไม่?')) {
      event.target.value = selected;
      return;
    }
    selected = event.target.value;
    render();
    root.querySelector('[data-athletics-event]')?.focus();
  }

  function onClick(event) {
    if (event.target.closest('[data-athletics-reload]') && (!dirty || confirm('โหลดใหม่โดยไม่บันทึกผลที่แก้ไขหรือไม่?'))) refresh();
  }

  async function onSubmit(event) {
    const form = event.target.closest('[data-athletics-round]');
    if (!form) return;
    event.preventDefault();
    if (pending || data?.role !== 'admin') return;
    const race = data.events.find(item => item.id === selected);
    const order = [1, 2, 3, 4].map(place => form.elements['winner-' + place]?.value || null);
    const filled = order.filter(Boolean);
    if (new Set(filled).size !== filled.length) {
      note('นักกีฬาหรือทีมผลัดซ้ำกัน กรุณาตรวจสอบอันดับ', true);
      return;
    }
    if (race.winners.some(id => id && !filled.includes(id)) &&
        !confirm('รายชื่อที่นำออกจะใช้เกียรติบัตรเดิมไม่ได้ ยืนยันการแก้ไขผลหรือไม่?')) return;
    const save = form.querySelector('button');
    const request = generation;
    pending = save.disabled = true;
    try {
      root.inert = true;
      const next = await entriesRequest('saveAthleticsResult', {key, version: data.version, eventId: race.id, round: 'winners', order});
      if (request !== generation) return;
      onSaved?.();
      data = next;
      render();
      note('บันทึกผลแล้ว');
    } catch (error) {
      if (request === generation) note(error.message, true);
    } finally {
      if (request === generation) pending = false;
      if (request === generation) root.inert = false;
      save.disabled = false;
    }
  }

  function close() {
    generation++;
    pending = false;
    root?.removeEventListener('change', onChange);
    root?.removeEventListener('click', onClick);
    root?.removeEventListener('submit', onSubmit);
    if (root) root.inert = false;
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
