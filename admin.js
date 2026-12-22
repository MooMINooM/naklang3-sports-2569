import {createAthleticsView} from './athletics.js?v=3';
import './button-choices.js?v=20261207-buttons';
import {mountEntries} from './entries-ui.js?v=20261218-school-submit';
import {organizerOverview} from './admin-overview.js?v=20261203-primary-petanque';
import {matchReport, scheduleCsv, pageWindow} from './competition-report.js?v=20261222-match-results';
import {showSimulationNotice} from './simulation-notice.js?v=20261124-score-test';
import {schoolNameMarkup, schoolLogoMarkup, handleSchoolLogoError} from './school-label.js?v=20261203-primary-petanque';
import {jointTeamFor} from './supabase/functions/naklang3-sports/team-numbering.js?v=20261201-joint';
import {filterResultMatches, resultCards, resultState, nextUnscored} from './admin-results.js?v=20261222-match-results';
import {readSports, saveMatch, saveDraw, saveTeamNumbers, saveMiddleSchools, saveJointTeam, randomizeGroups} from './sports-api.js?v=20261215-schedule-override';
import {
  SPORTS, LEVELS, levelName,scheduled,scheduleText, TYPES, STAGES, DAYS, escapeHtml as esc, hasScore, duration,
  minutes, clock, ordered, fieldName, options, blank, usesSets, setResult, displayedScore,
} from './sports-data.js?v=20261222-match-results';

const byId = id => document.getElementById(id);
const enrollment = mountEntries(byId('enrollment-view'));
const athletics = createAthleticsView();
const login = byId('login-form');
const loginPanel = byId('login-panel');
const workspace = byId('workspace');
const list = byId('matches');
const dialog = byId('match-dialog');
const form = byId('match-form');
const fields = form.elements;
const dayFilter = byId('day-filter');
const sportFilter = byId('sport-filter');
const roundFilter = byId('round-filter');
const levelFilter = byId('level-filter');
const typeFilter = byId('type-filter');
const drawDialog = byId('draw-dialog');
const drawForm = byId('draw-form');
const drawFields = drawForm.elements;
const numbersPanel = byId('team-numbers-panel');
const numbersForm = byId('team-numbers-form');
const teamNumbers = Array.from({length: 10}, (_, i) => String(i + 1));
const managedFields = ['sport', 'level', 'type', 'stage', 'group'];
const publishedFilter = byId('published-filter');
const scoreStatusFilter = byId('score-status-filter');
const matchSearch = byId('match-search');
let workspaceView = 'overview';
let listPage = 1;
let listLayout = 'cards';
let draftAtOpen = '';
let lastSavedId = '';
let toastTimer;
let data = blank;
let key = '';
let editing = null;
let scoreOnly = false;
let busy = false;
let clearSets = false;
let numberRows = [];
let numberPrevious = {};
let numbersDirty = false;
let middleDirty = false;
const setGrid = byId('set-grid');
setGrid.innerHTML = '<div class="set-grid-head"><span>เซต</span><strong id="set-team-home">ทีมที่ 1</strong><strong id="set-team-away">ทีมที่ 2</strong></div>' + [1,2,3].map(set =>
  '<div class="set-row" data-set-row="'+set+'"><div class="set-label">เซต '+set+'<small id="set-state-'+set+'"></small></div>' +
  ['home','away'].map(side => '<input data-set type="number" inputmode="numeric" min="0" max="999" step="1" name="'+side+'Set'+set+'" aria-label="แต้มเซต '+set+' '+(side==='home'?'ทีมที่ 1':'ทีมที่ 2')+'">').join('')+'</div>').join('');
const setFields = [...setGrid.querySelectorAll('input')];

dayFilter.innerHTML = options(DAYS, '', 'ทุกวัน');
sportFilter.innerHTML = options(SPORTS, '', 'ทุกกีฬา');
levelFilter.innerHTML = options(LEVELS, '', 'ทุกรุ่น');
typeFilter.innerHTML = options(TYPES, '', 'ทุกประเภท');

function status(id, message, error = false) {
  const target = byId(id);
  target.textContent = message;
  target.dataset.error = String(error);
  if(id==='workspace-status'){
    clearTimeout(toastTimer);
    if(message&&!error&&!message.startsWith('กำลัง')) toastTimer=setTimeout(()=>{if(target.textContent===message)target.textContent='';},6000);
  }
}

const levelLabels=sport=>Object.fromEntries(Object.keys(LEVELS).map(level=>[level,levelName(level,sport)]));

function render() {
  levelFilter.innerHTML=options(levelLabels(sportFilter.value),levelFilter.value,'ทุกรุ่น');
  loginPanel.hidden = Boolean(key);
  workspace.hidden = !key;
  if (!key) {document.body.classList.remove('organizer-signed-in');return;}
  showSimulationNotice(data, document.querySelector('#workspace .workspace-header'));
  document.body.classList.toggle('organizer-signed-in', Boolean(key));
  byId('workspace-title').textContent = ({athletics:'บันทึกผลกรีฑา',overview:'ภาพรวมการแข่งขัน',results:'บันทึกผลการแข่งขัน',schedule:'โปรแกรมและสนาม',knockout:'รอบรองฯ และรอบชิง',settings:'โรงเรียนและทีม',registrations:'ลงทะเบียนนักกีฬา',certificates:'เกียรติบัตร', 'school-access':'รหัสเข้าใช้งานโรงเรียน','entry-settings':'ตั้งค่ารับสมัครและผู้ออกเกียรติบัตร','certificate-template':'แม่แบบเกียรติบัตร'})[workspaceView];
  byId('organizer-overview').hidden = workspaceView !== 'overview';
  byId('enrollment-view').hidden = !['registrations','certificates','school-access','entry-settings','certificate-template'].includes(workspaceView);
  if(['registrations','certificates','school-access','entry-settings','certificate-template'].includes(workspaceView))enrollment.open(workspaceView,key);
  if (workspaceView === 'overview') byId('organizer-overview').innerHTML = organizerOverview(data);
  if (!numbersDirty) renderTeamNumbers();
  if (!middleDirty) renderMiddleSchools();
  renderJointTeam();
  renderGroupPreview();
  const drawInfo = data.groupDraw;
  byId('group-draw-summary').textContent = drawInfo ? 'สุ่มสายแล้ว ' + drawInfo.events + ' รายการ · คู่โรงเรียนร่วมสายหลากหลาย ' + drawInfo.before.distinctPairs + ' → ' + drawInfo.after.distinctPairs + '/' + drawInfo.after.possiblePairs + ' คู่ · คู่เดิมร่วมสายสูงสุด ' + drawInfo.after.maxPairMeetings + ' รายการ · รหัส ' + drawInfo.seed : 'ยังไม่ได้สุ่มกระจายสาย';

  byId('open-draw').disabled = !data.draws?.some(draw => draw.level !== 'middle');
  const publishedCount = data.matches.filter(match => match.published).length;
  byId('summary').textContent = data.matches.length + ' คู่ · เผยแพร่แล้ว ' + publishedCount + ' คู่';
  byId('settings-view').hidden = workspaceView !== 'settings';
  byId('results-view').hidden = ['settings','overview','registrations','certificates','school-access','entry-settings','certificate-template'].includes(workspaceView);
  byId('results-overview').hidden = ['athletics','settings','overview','schedule','registrations','certificates','school-access','entry-settings','certificate-template'].includes(workspaceView);
  const athleticsActive = workspaceView === 'athletics';
  byId('athletics-admin').hidden = !athleticsActive;
  for (const id of ['ball-report','ball-results','reset-filters']) byId(id).hidden = athleticsActive;
  if (athleticsActive) athletics.open(byId('athletics-admin'), key);
  else athletics.close();
  byId('results-title').textContent = athleticsActive ? 'เลือกประเภทและบันทึกอันดับ' : workspaceView === 'schedule' ? 'โปรแกรมการแข่งขันและสนาม' : workspaceView === 'knockout' ? 'คู่รอบรองฯ และรอบชิง' : 'เลือกคู่แข่งขันเพื่อกรอกผล';
  scoreStatusFilter.closest('label').hidden=true;
  dayFilter.closest('label').hidden=!data.matches.some(match=>match.day!=null);
  document.querySelectorAll('[data-workspace]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.workspace === workspaceView)));
  document.querySelectorAll('[data-sport-filter]').forEach(button => button.setAttribute('aria-pressed', String(!athleticsActive && button.dataset.sportFilter === sportFilter.value)));
  const base = filterResultMatches(data, {...activeFilters(), status: ''});
  for (const state of ['pending','completed','waiting']) byId('metric-'+state).textContent = base.filter(m => resultState(m) === state).length;
  byId('metric-total').textContent = base.length;
  document.querySelectorAll('[data-status-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.statusFilter === scoreStatusFilter.value)));
  const matches = visibleMatches();
  byId('list-summary').textContent = athleticsActive ? '' : 'แสดง '+matches.length+' คู่'+(scoreStatusFilter.value ? ' · '+({pending:'พร้อมบันทึกผล',completed:'บันทึกผลแล้ว',waiting:'รอระบุคู่แข่งขัน'})[scoreStatusFilter.value] : '');
  const page=pageWindow(matches,listPage);listPage=page.page;
  const report=workspaceView==='schedule'||listLayout==='report';
  list.innerHTML = report ? matchReport(page.items,data.fields,{logos:data.schoolLogos,admin:true}) : resultCards(page.items, data);
  byId('list-pagination').innerHTML = page.pages > 1 ? '<button type="button" data-list-page="'+(page.page-1)+'"'+(page.page===1?' disabled':'')+'>← ก่อนหน้า</button><span>หน้า '+page.page+' / '+page.pages+' · '+page.total+' คู่</span><button type="button" data-list-page="'+(page.page+1)+'"'+(page.page===page.pages?' disabled':'')+'>ถัดไป →</button>' : '';
  document.querySelector('.list-display').hidden=workspaceView==='schedule';
  document.querySelectorAll('[data-list-layout]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.listLayout===listLayout)));
  for(const id of ['print-schedule','export-schedule'])byId(id).disabled=!matches.length;
  if (lastSavedId) list.querySelector('[data-match-id="'+CSS.escape(lastSavedId)+'"]')?.classList.add('just-saved');
}
function activeFilters() {
  return {day:dayFilter.value,sport:sportFilter.value,level:levelFilter.value,type:typeFilter.value,round:roundFilter.value,published:publishedFilter.value,status:scoreStatusFilter.value,query:matchSearch.value};
}
function visibleMatches() { return filterResultMatches(data,{...activeFilters(),...(workspaceView==='schedule'?{status:''}:{})}); }
function selectWorkspace(view) {
  if(!['athletics','overview','results','schedule','knockout','settings','registrations','certificates','school-access','entry-settings','certificate-template'].includes(view))return;
  const previousView=workspaceView;
  workspaceView=view;listPage=1;
  if(view==='results' && previousView!=='results') scoreStatusFilter.value='pending';
  if(view==='schedule'){scoreStatusFilter.value='';roundFilter.value='';}
  if(view==='knockout') {roundFilter.value='knockout';dayFilter.value='';scoreStatusFilter.value='';}
  else if(view==='results' && roundFilter.value==='knockout') roundFilter.value='';
  render();
  const heading=byId('workspace-title');
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  if(previousView!==view)window.scrollTo(0,0);
}
function resetFilters() {
  for (const field of [dayFilter,sportFilter,levelFilter,typeFilter,roundFilter,publishedFilter,scoreStatusFilter]) field.value='';
  matchSearch.value='';workspaceView=['schedule','knockout'].includes(workspaceView)?workspaceView:'results';if(workspaceView==='knockout')roundFilter.value='knockout';listPage=1;render();

}

function endSession(message = '') {
  key = '';
  enrollment.reset();
  athletics.close();
  numbersDirty = middleDirty = false;
  workspaceView = 'overview';
  data = blank;
  list.replaceChildren();
  login.reset();
  status('login-status', message, Boolean(message));
  render();
  byId('key').focus();
}

async function refresh() {
  if (busy || !key) return;
  const activeKey = key;
  try {
    const latest = await readSports(activeKey);
    if (key !== activeKey) return;
    if (!latest.canEdit) {
      endSession('เซสชันผู้จัดสิ้นสุด กรุณาเข้าสู่ระบบอีกครั้ง');
      return;
    }
    data = latest;
    status('workspace-status', 'โหลดข้อมูลล่าสุดแล้ว');
    render();
  } catch (error) {
    if (key === activeKey) status('workspace-status', error.message, true);
  }
}

function edit(match, resultsOnly = false) {
  if (busy) return;
  editing = match || null;
  scoreOnly = Boolean(match && resultsOnly);
  byId('match-details').hidden = byId('match-details').disabled = scoreOnly;
  byId('match-context').hidden = !scoreOnly;
  byId('publish-match').hidden = scoreOnly;
  fields.published.disabled = scoreOnly;
  byId('save-match').textContent = scoreOnly ? 'บันทึกผล' : 'บันทึกคู่แข่งขัน';
  byId('save-match').disabled = scoreOnly && match.ready === false;
  byId('assign-from-score').hidden = !scoreOnly || match.ready !== false ||
    !['group', 'league'].includes(match.stage);
  if (scoreOnly) {
    byId('match-context-teams').innerHTML = '<div class="score-team home">'+schoolNameMarkup(match.home,data.schoolLogos)+'<small>ทีมที่ 1</small></div><span class="score-versus">พบ</span><div class="score-team away">'+schoolNameMarkup(match.away,data.schoolLogos)+'<small>ทีมที่ 2</small></div>';
    byId('match-context-details').textContent = [
      SPORTS[match.sport], levelName(match.level,match.sport) + TYPES[match.type], STAGES[match.stage],
      scheduleText(match), fieldName(data.fields,match.field), match.id,
    ].join(' · ');
  }
  const day = match ? (match.day ?? '') : (dayFilter.value || '');
  form.reset();
  clearSets = false;
  setFields.forEach((field, i) => { field.value = match?.scoreSets?.[Math.floor(i / 2)]?.[i % 2] ?? ''; });
  byId('form-title').textContent = scoreOnly ? 'บันทึกผล' + ' ' + SPORTS[match.sport] : match ? 'แก้ไขคู่แข่งขัน' : 'เพิ่มคู่แข่งขัน';
  fields.day.innerHTML = options(DAYS, day, 'รอกำหนดเวลา');
  fields.sport.innerHTML = options(SPORTS, match?.sport || sportFilter.value || 'football');
  fields.level.innerHTML = options(levelLabels(fields.sport.value), match?.level || 'upper');
  fields.type.innerHTML = options(TYPES, match?.type || 'boys');
  fields.start.value = match?.start || '';
  for (const field of ['home', 'away', 'homeScore', 'awayScore']) fields[field].value = match?.[field] ?? '';
  fields.home.readOnly = fields.away.readOnly = Boolean(match?.managed);
  for (const name of managedFields) fields[name].disabled = Boolean(match?.managed);
  fields.homeScore.disabled = fields.awayScore.disabled = match?.ready === false;
  fields.group.value = match?.group || 'A';
  fields.published.checked = match?.published || false;
  byId('schools').innerHTML = data.schools.map(school => '<option value="' + esc(school) + '"></option>').join('');
  syncMatchChoices(match?.stage, match?.field);
  updateScoreHint(match?.tieWinner || '');
  status('form-status', '');
  dialog.dataset.mode = scoreOnly ? 'score' : 'schedule';
  dialog.showModal();
  draftAtOpen = scoreDraftSignature();
  const focus = scoreOnly ? scoreInputs()[0] : fields.start;
  if (!focus?.disabled) focus?.focus({preventScroll:true});
}

function renderGroupPreview(){
  byId('group-preview').innerHTML=(data.groupPreview||[]).map(event=>{
    const [sport,level,type]=event.key.split(':');
    const label=[SPORTS[sport],levelName(level,sport),TYPES[type]].join(' · ');
    return '<article class="settings-preview-card"><h3>'+esc(label)+'</h3><ul>'+event.groups.map(group=>
      '<li><strong>สาย '+esc(group[0].slot[0])+'</strong> · '+group.map(team=>esc(team.school)).join(' / ')+'</li>').join('')+'</ul></article>';
  }).join('');
}

function syncMatchChoices(stage = fields.stage.value, field = fields.field.value) {
  const [sport, level, type, day, start] = ['sport', 'level', 'type', 'day', 'start'].map(name => fields[name].value);
  fields.level.innerHTML=options(levelLabels(sport),level);
  const stages = level === 'middle' ? {group: STAGES.group,semi: STAGES.semi,third: STAGES.third,final: STAGES.final} : Object.fromEntries(
    Object.entries(STAGES).filter(([id]) => id !== 'league'));
  fields.stage.innerHTML = options(stages, stage);
  byId('group-field').hidden = fields.stage.value !== 'group';
  const key=[sport,level,type].join(':');
  const preview=data.groupPreview?.find(event=>event.key===key);
  const group=preview?.groups.find(schools=>schools[0].slot[0]===fields.group.value);
  const eventMatches=(data.matches||[]).filter(row=>row.sport===sport&&row.level===level&&row.type===type);
  let choices=(data.schools||[]).map(school=>[school,'']);
  if(fields.stage.value==='group'&&group) choices=group.map(team=>['สาย '+team.slot[0]+' · ทีม '+team.slot.slice(1),team.school]);
  if(level==='middle'&&fields.stage.value==='group'){const draw=data.draws?.find(row=>row.key===key);choices=(fields.group.value==='A'?[1,2]:fields.group.value==='B'?[3,4]:[]).map(slot=>['ทีม '+slot,draw?.teams?.[String(slot)]||'']);}
  if(fields.stage.value==='league'){const draw=data.draws?.find(row=>row.key===key);choices=(data.middleSchoolNumbers||[]).map((number,index)=>['ทีม '+(index+1),draw?.teams?.[String(index+1)]||data.teamNumbers[number]]);}
  if(fields.stage.value==='semi') choices=['แชมป์สายตามประกบ¹','รองแชมป์สายผลงานดีที่สุด','แชมป์สายที่เหลือ 1','แชมป์สายที่เหลือ 2'].map(label=>[label,'']);
  if(level==='middle'&&fields.stage.value==='semi') choices=['อันดับ 1 สาย A','อันดับ 2 สาย B','อันดับ 1 สาย B','อันดับ 2 สาย A'].map(label=>[label,'']);
  if(['third','final'].includes(fields.stage.value)) choices=eventMatches.filter(row=>row.stage==='semi').map(row=>[(fields.stage.value==='third'?'แพ้ ':'ชนะ ')+row.id,'']);
  byId('schools').innerHTML=choices.map(([value,label])=>'<option value="'+esc(value)+'" label="'+esc(label||value)+'"></option>').join('');

  const available = data.fields.filter(venue => {
    const rule = data.settings.fieldConversions?.[venue.id] || {day: data.settings.convertDay, time: data.settings.convertTime};
    const convertDay = rule.day, convertTime = rule.time;
    const converted = Number(day) > Number(convertDay) || (Number(day) === Number(convertDay) && start >= convertTime);
    const levels = ['F2', 'F3'].includes(venue.id) && convertDay && convertTime && converted
      ? ['upper', 'middle'] : venue.levels.split(',');
    return venue.sport === sport && (levels.includes(level) || !day && !start && venue.id === field) && (!venue.type || venue.type === type);
  });
  fields.field.innerHTML = options(Object.fromEntries(available.map(venue => [venue.id, venue.name])), field, 'เลือกสนาม');
}

fields.group.addEventListener('change',()=>syncMatchChoices());

login.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const input = new FormData(login).get('key');
  const button = login.querySelector('button');
  button.disabled = busy = true;
  status('login-status', 'กำลังตรวจรหัส…');
  try {
    const result = await readSports(input);
    if (!result.canEdit) throw new Error('รหัสผู้จัดไม่ถูกต้อง');
    key = input;
    data = result;
    if (location.hash === '#athletics') workspaceView = 'athletics';
    login.reset();
    status('login-status', '');
    status('workspace-status', '');
    render();
    byId('workspace-title').setAttribute('tabindex','-1');byId('workspace-title').focus();
  } catch (error) {
    status('login-status', error.message, true);
  } finally {
    button.disabled = busy = false;
  }
});

byId('clear-result').addEventListener('click', () => {
  setFields.forEach(field => field.value='');fields.homeScore.value=fields.awayScore.value='';fields.tieWinner.value='';clearSets=true;updateScoreHint();
});
form.addEventListener('click', event => {
  const button=event.target.closest('[data-score-step]');if(!button||busy||editing?.ready===false)return;
  const [name, step] = button.dataset.scoreStep.split(':');
  const input = fields[name];
  input.value = Math.max(0, Math.min(Number(input.max), Number(input.value || 0) + Number(step)));
  updateScoreHint();
});
form.addEventListener('input',event=>{if(['homeScore','awayScore'].includes(event.target.name))updateScoreHint();});
form.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.ctrlKey||event.metaKey||!scoreOnly||event.target.tagName!=='INPUT')return;
  event.preventDefault();
  const inputs = scoreInputs();
  (inputs[inputs.indexOf(event.target)+1]||byId('save-match')).focus();
});
setGrid.addEventListener('input', () => updateScoreHint());
form.addEventListener('change', event => {
  if (['sport', 'level', 'type', 'stage', 'day', 'start'].includes(event.target.name)) syncMatchChoices();
  updateScoreHint();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !key || (scoreOnly && editing.ready === false)) return;
  if(scoreOnly&&!validScoreDraft()){updateScoreHint();return;}
  const continueNext=event.submitter?.id==='save-next';
  const overrideSchedule=!scoreOnly && event.submitter?.id==='save-schedule-override';
  if (overrideSchedule && !window.confirm('ยืนยันบันทึกคู่นี้โดยข้ามเงื่อนไขเวลา สนาม เวลาพัก และคิวชนหรือไม่?')) return;
  const values=new FormData(form);
  const match=Object.fromEntries(values);
  if (scoreOnly) {
    for (const field of ['day', 'start', 'sport', 'level', 'type', 'stage', 'group', 'field', 'home', 'away']) {
      match[field] = editing[field];
    }
  }
  match.id = editing?.id || '';
  if (editing?.managed) {
    for (const name of managedFields) match[name] = editing[name];
    match.home = editing.rawHome;
    match.away = editing.rawAway;
  }
  match.day = match.day ? Number(match.day) : null;
  match.home = match.home.trim();
  match.away = match.away.trim();
  match.group = match.stage === 'group' ? match.group : '';
  match.published = scoreOnly ? editing.published : values.has('published');
  for (const field of ['homeScore', 'awayScore']) match[field] = match[field] ? Number(match[field]) : '';

  if (editing && !scoreOnly) {
    match.homeScore = editing.homeScore;
    match.awayScore = editing.awayScore;
    match.tieWinner = editing.tieWinner;
  } else if (usesSets(match.sport)) {
    const volleyballTotals = match.sport === 'volleyball' && !fields.homeScore.disabled &&
      match.homeScore !== '' && match.awayScore !== '';
    if (volleyballTotals && data.formatVersion < 8) {
      status('form-status', 'ระบบยังไม่พร้อมบันทึกเฉพาะจำนวนเซต กรุณาลองใหม่หลังอัปเดตระบบ', true);
      return;
    }
    if (data.formatVersion < 5) {
      status('form-status', 'กรุณาโหลดหน้าใหม่หลังระบบเปิดบันทึกแต้มรายเซต', true);
      return;
    }
    try {
      const sets = enteredSets();
      if (sets.length && !setResult(sets).finished) throw new Error('กรอกผลจนทีมหนึ่งชนะครบ 2 เซต');
      if (sets.length || volleyballTotals || clearSets || editing?.scoreSets?.length) match.scoreSets = sets;
      else if (editing && editing.sport === match.sport) {
        match.homeScore = editing.homeScore;
        match.awayScore = editing.awayScore;
      }
    } catch (error) {
      status('form-status', error.message, true);
      return;
    }
  }

  if (match.sport === 'football' && match.homeScore === 0 && match.awayScore === 0 &&
      ['group','league'].includes(match.stage) && match.tieWinner && data.formatVersion < 8) {
    status('form-status', 'ระบบยังไม่พร้อมบันทึกผลจุดโทษรอบนี้ กรุณาลองใหม่หลังอัปเดตระบบ', true);
    return;
  }

  const save = byId('save-match');
  const cancel = byId('cancel-match');
  busy=save.disabled=cancel.disabled=byId('save-next').disabled=byId('close-match').disabled=true;
  form.inert=true;form.setAttribute('aria-busy','true');
  status('form-status', 'กำลังบันทึกผลการแข่งขัน…');
  try {
    await saveMatch(key, match, {overrideSchedule});
    data = await readSports(key);
    const wasScoreOnly=scoreOnly;lastSavedId=match.id;dialog.close();render();
    const next=continueNext?nextUnscored(filterResultMatches(data,{...activeFilters(),status:''}),match.id):null;
    status('workspace-status',wasScoreOnly?'บันทึกผล '+match.id+' แล้ว · หน้าผู้ชมและทีมเข้ารอบอัปเดตอัตโนมัติ'+(continueNext&&!next?' · ครบทุกคู่ที่พร้อมลงผลในรายการที่เลือกแล้ว':''):'บันทึกคู่แข่งขันแล้ว');
    busy=false;form.inert=false;form.removeAttribute('aria-busy');if(next)edit(next,true);else byId('workspace-status').focus({preventScroll:true});
  } catch (error) {
    status('form-status', error.message, true);
  } finally {
    busy=cancel.disabled=byId('close-match').disabled=false;form.inert=false;form.removeAttribute('aria-busy');updateSaveAvailability();
  }
});
function scoreDraftSignature(){return JSON.stringify([...new FormData(form)])+String(clearSets);}
function allowClose(){return !busy&&(scoreDraftSignature()===draftAtOpen||window.confirm('ยังไม่ได้บันทึกการแก้ไข ต้องการปิดหน้านี้หรือไม่?'));}
dialog.addEventListener('cancel',event=>{if(!allowClose())event.preventDefault();});
for(const id of ['cancel-match','close-match'])byId(id).addEventListener('click',()=>{if(allowClose())dialog.close();});
byId('logout').addEventListener('click', () => { if (!busy) endSession(); });
byId('refresh').addEventListener('click', refresh);
byId('open-knockout').addEventListener('click',()=>{if(!busy)selectWorkspace('knockout');});
document.querySelectorAll('[data-workspace]:not(#open-knockout)').forEach(button=>button.addEventListener('click',()=>{if(!busy)selectWorkspace(button.dataset.workspace);}));
document.querySelectorAll('[data-status-filter]').forEach(button=>button.addEventListener('click',()=>{scoreStatusFilter.value=button.dataset.statusFilter;workspaceView='results';listPage=1;render();}));
document.querySelectorAll('[data-sport-filter]').forEach(button=>button.addEventListener('click',()=>{sportFilter.value=button.dataset.sportFilter;listPage=1;if(workspaceView==='athletics')selectWorkspace('results');else render();}));
byId('reset-filters').addEventListener('click',resetFilters);matchSearch.addEventListener('input',()=>{listPage=1;render();});
byId('new-match').addEventListener('click', () => edit());
for (const filter of [dayFilter, sportFilter, publishedFilter, roundFilter, levelFilter, typeFilter, scoreStatusFilter]) filter.addEventListener('change', ()=>{listPage=1;render();});
list.addEventListener('click', event => {
  if(event.target.closest('[data-reset-filters]')){resetFilters();return;}
  const resolver=event.target.closest('[data-resolve-tie], [data-assign-school]');
  if(resolver){
    const row=data.matches.find(m=>m.id===(resolver.dataset.resolveTie||resolver.dataset.assignSchool));
    if(!row||busy)return;
    if(resolver.dataset.resolveTie){byId('open-draw').click();drawFields.event.value=[row.sport,row.level,row.type].join(':');renderDraw();}
    else{selectWorkspace('settings');showSettingsPage(row.level==='middle'?'middle':'registry');(row.level==='middle'?byId('middle-schools-form'):numbersPanel).scrollIntoView({behavior:'smooth',block:'start'});}
    return;
  }
  const action = event.target.closest('[data-edit], [data-score]');
  const id = action?.dataset.score || action?.dataset.edit;
  const match = id && data.matches.find(row => row.id === id);
  if (match) edit(match, Boolean(action.dataset.score));
});
byId('assign-from-score').addEventListener('click', () => {
  dialog.close();
  focusSchoolRegistry();
});

function scoreInputs() {
  return [fields.homeScore, fields.awayScore, ...setFields, fields.tieWinner].filter(field => !field.matches(':disabled'));
}

function volleyballSetTotals(home, away) {
  if (home === '' || away === '') return false;
  const h = Number(home), a = Number(away);
  return h === 2 && [0, 1].includes(a) || a === 2 && [0, 1].includes(h);
}

function enteredSets() {
  const sets = [];
  for (let i = 0; i < setFields.length; i += 2) {
    const inputs = setFields.slice(i, i + 2);
    if (inputs.some(field => field.validity.badInput)) throw new Error('กรอกแต้มเป็นจำนวนเต็ม 0–999');
    const pair = inputs.map(field => field.value);
    if (pair.every(score => score === '')) continue;
    if (sets.length !== i / 2 || pair.some(score => score === '')) throw new Error('กรอกแต้มทั้งสองทีมตามลำดับเซต');
    sets.push(pair.map(Number));
  }
  return sets;
}

function syncThirdSet() {
  const first=setFields.slice(0,4).map(field=>field.value);
  let split=false,finished=false;
  if(first.every(value=>value!=='')) {
    try {const r=setResult([[Number(first[0]),Number(first[1])],[Number(first[2]),Number(first[3])]]);finished=r.finished;split=!finished;}
    catch {}
  }
  if(finished) setFields.slice(4).forEach(field=>field.value='');
  setFields.slice(4).forEach(field=>field.disabled=editing?.ready===false || !split);
  setGrid.querySelector('[data-set-row="3"]').classList.toggle('is-disabled',!split);
  byId('set-state-3').textContent=finished?'จบใน 2 เซต':split?'เซตตัดสิน':'กรอกเซต 1–2 ก่อน';
}
function validScoreDraft() {
  if(editing?.ready===false)return false;
  if (fields.sport.value === 'volleyball' && !fields.homeScore.disabled) {
    const h = fields.homeScore.value, a = fields.awayScore.value;
    if (fields.homeScore.validity.badInput || fields.awayScore.validity.badInput) return false;
    return volleyballSetTotals(h, a) || h === '' && a === '' && clearSets && editing && hasScore(editing);
  }
  if(usesSets(fields.sport.value)) {
    try {const sets=enteredSets();return sets.length?setResult(sets).finished:Boolean(clearSets&&editing&&hasScore(editing))||Boolean(editing&&hasScore(editing)&&!editing.scoreSets?.length&&!clearSets);}catch{return false;}
  }
  const values=[fields.homeScore.value,fields.awayScore.value];
  if(values.every(value=>value===''))return Boolean(clearSets&&editing&&hasScore(editing));
  if(values.some(value=>value==='')||values.some(value=>!Number.isInteger(Number(value))||Number(value)<0||Number(value)>999))return false;
  return !(Number(values[0])===Number(values[1])&&['quarter','semi','third','final'].includes(fields.stage.value))||['home','away'].includes(fields.tieWinner.value);
}
function updateSaveAvailability() {
  const valid=!scoreOnly||validScoreDraft();
  byId('save-match').disabled=busy||!valid;
  const overrideButton=byId('save-schedule-override');
  overrideButton.hidden=scoreOnly;
  overrideButton.disabled=busy||scoreOnly;
  byId('save-next').hidden=!scoreOnly;
  byId('save-next').disabled=busy||!valid;
}
function updateScoreHint(tieWinner=fields.tieWinner.value) {
  const sport = fields.sport.value;
  const setSport = usesSets(sport), volleyball = sport === 'volleyball', unresolved = editing?.ready === false;
  const names=[fields.home.value||'ทีมที่ 1',fields.away.value||'ทีมที่ 2'];
  const preview=byId('score-preview');
  if(editing&&!scoreOnly) {
    byId('single-scores').hidden=byId('set-scores').hidden=byId('tie-field').hidden=true;
    fields.homeScore.disabled=fields.awayScore.disabled=byId('set-scores').disabled=fields.tieWinner.disabled=true;
    fields.tieWinner.required=false;preview.hidden=true;byId('clear-result').hidden=true;status('score-hint','');updateSaveAvailability();return;
  }
  preview.hidden=false;byId('clear-result').hidden=!editing||!hasScore(editing);
  const unit = volleyball ? 'จำนวนเซตที่ชนะ' : sport === 'football' ? 'ประตู' : 'แต้ม';
  document.querySelector('#single-home span').textContent=unit+'ทีมที่ 1';document.querySelector('#single-away span').textContent=unit+'ทีมที่ 2';
  fields.homeScore.setAttribute('aria-label',unit+' '+names[0]);fields.awayScore.setAttribute('aria-label',unit+' '+names[1]);
  const enteringSetPoints = setSport && setFields.some(field => field.value !== '' || field.validity.badInput);
  const hideTotals = setSport && !volleyball;
  byId('single-scores').hidden = hideTotals || volleyball && enteringSetPoints;
  fields.homeScore.disabled = fields.awayScore.disabled = byId('single-scores').hidden || unresolved;
  fields.homeScore.max = fields.awayScore.max = volleyball ? 2 : 999;
  byId('set-scores').hidden = !setSport;
  byId('set-scores').disabled = !setSport || unresolved;
  document.querySelectorAll('[data-score-step]').forEach(button => button.disabled = fields.homeScore.disabled || busy);
  byId('set-legend').textContent = volleyball ? 'แต้มรายเซต (ถ้าทราบ)' : 'แต้มรายเซต';
  byId('set-help').textContent = volleyball
    ? 'กรอกเฉพาะจำนวนเซตที่ชนะได้ หากกรอกแต้มรายเซต ระบบจะนับเซตให้'
    : 'ชนะ 2 ใน 3 เซต · ระบบรวมเซตและระบุผู้ชนะให้';
  let message='',error=false,title='ผลที่จะเผยแพร่',score='–',detail='กรอกคะแนนเพื่อดูสรุปผล',winner='';
  if(unresolved){message=['group','league'].includes(fields.stage.value)?'กำหนดโรงเรียนให้ครบก่อนกรอกผล':'รอผลรอบก่อนหน้าเพื่อยืนยันคู่แข่งขัน';detail=message;}
  if(setSport) {
    byId('tie-field').hidden=fields.tieWinner.disabled=true;fields.tieWinner.required=false;
    byId('set-team-home').textContent='ทีมที่ 1';byId('set-team-away').textContent='ทีมที่ 2';
    setFields.forEach((field,i)=>field.setAttribute('aria-label','แต้มเซต '+(Math.floor(i/2)+1)+' '+names[i%2]));syncThirdSet();
    try {
      const sets=enteredSets(),result=setResult(sets),legacy=editing&&hasScore(editing)&&!editing.scoreSets?.length&&!clearSets;
      if(!unresolved&&sets.length){score=result.wins.join(' – ');title='ผลรวมเซต';detail='แต้มรวม '+result.points.join(' – ');if(result.finished)winner=names[result.wins[0]===2?0:1];else message='กรอกผลให้ครบจนทีมหนึ่งชนะ 2 เซต';}
      else if (!unresolved && volleyball && (fields.homeScore.value !== '' || fields.awayScore.value !== '' ||
          fields.homeScore.validity.badInput || fields.awayScore.validity.badInput)) {
        const h = fields.homeScore.value, a = fields.awayScore.value;
        title = 'ผลรวมเซต';
        score = (h || '–') + ' – ' + (a || '–');
        detail = 'บันทึกเฉพาะจำนวนเซต';
        if (volleyballSetTotals(h, a)) winner = names[Number(h) === 2 ? 0 : 1];
        else message = 'กรอกผล 2–0 หรือ 2–1 ตามฝั่งผู้ชนะ';
      }
      else if(!unresolved&&legacy&&!volleyball){score=editing.homeScore+' – '+editing.awayScore;detail='ผลเดิมยังไม่มีแต้มรายเซต';}
      else if(!unresolved&&clearSets){message='ผลคู่นี้จะถูกล้างเมื่อกดบันทึก';detail='เตรียมล้างผลการแข่งขัน';}
      else if(!unresolved)message=volleyball?'กรอกจำนวนเซตที่ชนะของทั้งสองทีม':'กรอกแต้มทั้งสองทีมในแต่ละเซต';
    }catch(failure){message=failure.message;error=true;detail='กรอกแต้มให้ครบตามลำดับเซต';}
  }else{
    const h=fields.homeScore.value,a=fields.awayScore.value,complete=h!==''&&a!=='';
    const tied = complete && Number(h) === Number(a);
    const shootout = tied && sport === 'football' && Number(h) === 0;
    const needsWinner = tied && ['quarter','semi','third','final'].includes(fields.stage.value);
    const canChooseWinner = !unresolved && (shootout || needsWinner);
    byId('tie-label').textContent = shootout ? 'ผู้ชนะการยิงจุดโทษ' : 'ผู้ชนะกรณีตัดสินเมื่อคะแนนเท่ากัน';
    fields.tieWinner.innerHTML = options({home:names[0],away:names[1]}, canChooseWinner ? tieWinner : '',
      shootout && !needsWinner ? 'ยังไม่มีผลจุดโทษ' : 'เลือกโรงเรียนผู้ชนะ');
    fields.tieWinner.disabled = !canChooseWinner;
    fields.tieWinner.required = canChooseWinner && needsWinner;
    byId('tie-field').hidden = !canChooseWinner;
    if(!unresolved&&complete){
      if([h,a].some(x=>!Number.isInteger(Number(x))||Number(x)<0||Number(x)>999)){message='กรอกคะแนนเป็นจำนวนเต็ม 0–999';error=true;}
      else {
        const winnerSide = fields.tieWinner.value;
        const result = {sport, homeScore:Number(h), awayScore:Number(a), winnerSide};
        score = displayedScore(result, 'home') + ' – ' + displayedScore(result, 'away');
        detail = tied ? 'เสมอ' : unit;
        if (canChooseWinner && winnerSide) {
          winner = names[winnerSide === 'home' ? 0 : 1];
          detail = shootout ? 'ชนะจุดโทษ' : 'ชนะในการตัดสิน';
        } else if (canChooseWinner) {
          message = needsWinner ? 'เลือกผู้ชนะก่อนบันทึก' : 'เลือกผู้ชนะเมื่อทราบผลจุดโทษ';
        } else if (!tied) winner = Number(h) > Number(a) ? names[0] : names[1];
      }
    }else if(!unresolved)message=clearSets?'ผลคู่นี้จะถูกล้างเมื่อกดบันทึก':'กรอก'+unit+'ให้ครบทั้งสองทีม';
  }
  preview.dataset.complete=String(Boolean(winner||detail==='เสมอ'));
  preview.innerHTML='<span class="preview-title">'+esc(title)+'</span><strong class="preview-score">'+esc(score)+'</strong><span>'+esc(detail)+'</span>'+(winner?'<strong class="preview-winner">ผู้ชนะ · '+esc(winner)+'</strong>':'');
  status('score-hint',message,error);updateSaveAvailability();
}

function drawOptions() {
  return Object.fromEntries((data.draws || []).filter(draw => draw.level !== 'middle').map(draw => [
    draw.key, SPORTS[draw.sport] + ' · ' + levelName(draw.level,draw.sport) + TYPES[draw.type],
  ]));
}

function renderDraw() {
  const draw = data.draws.find(item => item.key === drawFields.event.value);
  if (!draw) return;
  const numbered = Object.keys(draw.numbers || {}).length > 0;
  drawFields.tieOrder.placeholder = numbered ? '1, 5, 9' : 'A1, B2, C1';
  drawFields.tieOrder.value = numbered
    ? draw.tieOrder.split(',').map(slot => draw.numbers[slot]).filter(Boolean).join(', ')
    : draw.tieOrder;
  byId('draw-tie-help').textContent = numbered
    ? 'ใส่เลขทีมตามที่เห็นในตารางแข่ง จากอันดับสูงไปต่ำตามผลตัดสินของกรรมการ'
    : 'ใส่รหัสทีมจากอันดับสูงไปต่ำตามผลตัดสินของกรรมการ';

  status('draw-status', '');
}

byId('open-draw').addEventListener('click', () => {
  if (busy || !data.draws?.length) return;
  drawFields.event.innerHTML = options(drawOptions(), drawFields.event.value);
  renderDraw();
  drawDialog.showModal();
});
drawFields.event.addEventListener('change', renderDraw);
byId('close-draw').addEventListener('click', () => { if (!busy) drawDialog.close(); });
drawDialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
drawForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !key) return;
  const draw = data.draws.find(item => item.key === drawFields.event.value);
  if (!draw) return;
  let tieOrder = drawFields.tieOrder.value;
  if (Object.keys(draw.numbers || {}).length) {
    const slotsByNumber = new Map(Object.entries(draw.numbers).map(([slot, number]) => [number, slot]));
    const slots = tieOrder.trim().split(/[\s,]+/).filter(Boolean).map(number => slotsByNumber.get(number));
    if (slots.some(slot => !slot) || new Set(slots).size !== slots.length) {
      status('draw-status', 'ใส่เฉพาะเลขทีมที่อยู่ในรายการนี้และเรียงโดยไม่ซ้ำกัน', true);
      return;
    }
    tieOrder = slots.join(',');
  }
  const save = byId('save-draw');
  busy = save.disabled = drawFields.event.disabled = true;
  status('draw-status', 'กำลังบันทึกลำดับ…');
  try {
    await saveDraw(key, {key: draw.key, tieOrder});
    data = await readSports(key);
    render();
    renderDraw();
    status('draw-status', 'บันทึกลำดับแล้ว');
  } catch (error) {
    status('draw-status', error.message, true);
  } finally {
    busy = save.disabled = drawFields.event.disabled = false;
  }
});

function schoolNumberRow(name, index) {
  const logo = data.schoolLogos?.[name] || '';
  return '<div class="school-registry-row"><label>ชื่อโรงเรียน<input name="school-' + index +
    '" maxlength="100" placeholder="ชื่อโรงเรียน" value="' + esc(name) + '"></label>' +
    '<label>ลิงก์โลโก้ (ถ้ามี)<span class="school-logo-entry"><span id="number-logo-' + index + '">' +
    schoolLogoMarkup(name, data.schoolLogos) + '</span><input type="url" name="logo-' + index +
    '" maxlength="1500" placeholder="https://…" value="' + esc(logo) + '"></span></label></div>';
}

function renderTeamNumbers() {
  numberPrevious = Object.fromEntries(teamNumbers.map(number => [number, data.teamNumbers?.[number] || '']));
  numberRows = teamNumbers.map(number => numberPrevious[number]).filter(Boolean);
  const rows = numberRows.map(schoolNumberRow);
  byId('team-number-fields').innerHTML = rows.join('');
  byId('school-registry-empty').hidden = rows.length > 0;
  byId('save-team-numbers').hidden = rows.length === 0;
  byId('team-numbers-summary').textContent = rows.length + ' โรงเรียนในทะเบียน';
  status('team-numbers-status', '');
}

const jointForm = byId('joint-team-form');
function renderJointTeam(){
  if (!data.teamNumbers) {jointForm.reset();byId('joint-team-members').replaceChildren();return;}
  const fields=jointForm.elements;
  const previous=fields.event.value;
  const catalog=data.events?.map(event=>({key:[event.sport,event.level,event.type].join(':')}))||data.draws;
  const events=Object.fromEntries(catalog.map(event=>{
    const [sport,level,type]=event.key.split(':');
    return [event.key,[SPORTS[sport],levelName(level,sport),TYPES[type]].filter(Boolean).join(' · ')];
  }));
  fields.event.innerHTML=options(events,previous,'เลือกรายการแข่งขัน');
  const selected=fields.event.value;
  const joint=selected ? jointTeamFor(data.teamNumbers,selected,data.jointTeams) : null;
  const pool=selected.split(':')[1]==='middle' ? data.middleSchoolNumbers : Object.keys(data.teamNumbers);
  const schools=Object.fromEntries(pool.filter(number=>data.teamNumbers[number]).map(number=>[number,data.teamNumbers[number]]));
  const eligibleCount=Object.keys(schools).length;
  const ready=Boolean(selected)&&eligibleCount>=2;
  fields.event.disabled=Object.values(data.teamNumbers).filter(Boolean).length<2;
  fields.coordinator.disabled=fields.name.disabled=!ready;
  jointForm.querySelector('button[type="submit"]').disabled=!ready;
  byId('joint-team-members').innerHTML=ready ? '<fieldset><legend>โรงเรียนสมาชิก</legend>'+Object.entries(schools).map(([number,name])=>'<label><input type="checkbox" name="members" value="'+esc(number)+'"'+(joint?.members.includes(number)?' checked':'')+'> '+esc(name)+'</label> ').join('')+'</fieldset>' : fields.event.disabled ? '<p class="school-settings-note">เพิ่มโรงเรียนในทะเบียนอย่างน้อย 2 แห่งก่อน</p>' : selected ? '<p class="school-settings-note">รายการนี้ยังมีโรงเรียนที่เลือกได้ไม่ถึง 2 แห่ง</p>' : '';
  fields.coordinator.innerHTML=options(schools,joint?.coordinator,'เลือกผู้ประสานงาน');
  fields.name.value=joint?.name||'';
}
jointForm.elements.event.addEventListener('change',renderJointTeam);
jointForm.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy||!key)return;
  const values=new FormData(jointForm);
  busy=jointForm.inert=true;
  try{
    await saveJointTeam(key,{eventKey:values.get('event'),members:values.getAll('members'),coordinator:values.get('coordinator'),name:values.get('name')});
    data=await readSports(key);
    render();
    status('joint-team-status','บันทึกทีมร่วมแล้ว');
  }catch(error){status('joint-team-status',error.message,true);}
  finally{busy=jointForm.inert=false;}
});

byId('add-school-number').addEventListener('click', () => {
  if (busy || !key) return;
  if (numberRows.length >= teamNumbers.length) {
    status('team-numbers-status', 'ทะเบียนนี้รองรับสูงสุด 10 โรงเรียน', true);
    return;
  }
  const index = numberRows.length;
  numberRows.push('');
  numbersDirty = true;
  byId('team-number-fields').insertAdjacentHTML('beforeend', schoolNumberRow('', index));
  byId('school-registry-empty').hidden = true;
  byId('save-team-numbers').hidden = false;
  numbersForm.elements['school-' + index].focus();
});
function focusSchoolRegistry() {
  if (busy || !data.teamNumbers) return;
  selectWorkspace('settings');
  numbersPanel.scrollIntoView({behavior: 'smooth', block: 'start'});
  byId('add-school-number').focus({preventScroll: true});
}
numbersForm.addEventListener('input', () => { numbersDirty = true; });
numbersForm.addEventListener('change', event => {
  if (!event.target.name.startsWith('school-')) return;
  const index = Number(event.target.name.slice(7));
  const logo = data.schoolLogos?.[event.target.value.trim()] || '';
  numbersForm.elements['logo-' + index].value = logo;
  byId('number-logo-' + index).innerHTML = schoolLogoMarkup(event.target.value.trim(), data.schoolLogos);
});

function enteredTeamNumbers(values) {
  const teams = Object.fromEntries(teamNumbers.map(number => [number, '']));
  const logos = {};
  const names = new Set();
  for (let index = 0; index < numberRows.length; index++) {
    const name = String(values.get('school-' + index) || '').trim();
    const logo = String(values.get('logo-' + index) || '').trim();
    if (!name && !logo) continue;
    if (!name) throw new Error('กรอกชื่อโรงเรียนแถวที่ '+(index+1));
    if (names.has(name)) throw new Error('โรงเรียน '+name+' มีชื่อซ้ำ');
    const original=numberRows[index];
    const number=teamNumbers.find(key=>original&&numberPrevious[key]===original) ||
      teamNumbers.find(key=>!numberPrevious[key]&&!teams[key]);
    if (!number) throw new Error('ทะเบียนรองรับสูงสุด 10 โรงเรียน');
    teams[number] = name;
    logos[number] = logo;
    names.add(name);
  }
  return {teams, previous: {...numberPrevious}, logos};
}

numbersForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !key) return;
  let input;
  try {
    input = enteredTeamNumbers(new FormData(numbersForm));
  } catch (error) {
    status('team-numbers-status', error.message, true);
    return;
  }
  const save = byId('save-team-numbers');
  busy = save.disabled = true;
  byId('team-number-fields').inert = true;
  status('team-numbers-status', 'กำลังบันทึกโรงเรียน…');
  try {
    await saveTeamNumbers(key, input);
    data = await readSports(key);
    numbersDirty = false;
    render();
    status('team-numbers-status', 'บันทึกทะเบียนโรงเรียนแล้ว');
  } catch (error) {
    status('team-numbers-status', error.message, true);
  } finally {
    busy = save.disabled = false;
    byId('team-number-fields').inert = false;
  }
});

byId('randomize-groups').addEventListener('click', async () => {
  if (busy || !key) return;
  if (numbersDirty) {
    status('workspace-status', 'บันทึกหมายเลขโรงเรียนก่อนสุ่มสาย', true);
    return;
  }
  const button = byId('randomize-groups');
  busy = button.disabled = true;
  status('workspace-status', 'กำลังสุ่มสายเพื่อกระจายคู่โรงเรียนร่วมสาย…');
  try {
    await randomizeGroups(key);
    data = await readSports(key);
    render();
    status('workspace-status', 'บันทึกผลสุ่มสายแล้ว เวลาเริ่ม จบ และสนามใช้คิวเดิม');
  } catch (error) {
    status('workspace-status', error.message, true);
  } finally {
    busy = button.disabled = false;
  }
});

function renderMiddleSchools() {
  const selected = data.middleSchoolNumbers || [];
  const choices = Object.fromEntries(teamNumbers.filter(number => data.teamNumbers?.[number]).map(number =>
    [number, 'ทีม ' + number + ' · ' + data.teamNumbers[number]]));
  byId('middle-school-fields').innerHTML = Array.from({length: 4}, (_, i) =>
    '<label>ช่องแข่งขันมัธยม ' + (i + 1) + '<select name="middle-' + i + '" required>' +
      options(choices, selected[i] || '', 'เลือกโรงเรียนขยายโอกาส') + '</select></label>').join('');
  byId('middle-schools-summary').textContent = selected.length === 4 ? 'กำหนดครบ 4 โรงเรียนแล้ว' : 'ยังไม่ได้กำหนดโรงเรียนขยายโอกาส';
  const enoughSchools = Object.keys(choices).length >= 4;
  for (const field of byId('middle-school-fields').querySelectorAll('select')) field.disabled = !enoughSchools;
  byId('save-middle-schools').disabled = data.formatVersion < 7 || !enoughSchools;
  if (!enoughSchools) byId('middle-schools-summary').textContent = 'เพิ่มโรงเรียนในทะเบียนอย่างน้อย 4 แห่งก่อน';
}
byId('middle-schools-form').addEventListener('change', () => { middleDirty = true; });
byId('middle-schools-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !key) return;
  if (numbersDirty) { status('middle-schools-status', 'บันทึกหมายเลขโรงเรียนก่อนเลือกโรงเรียนขยายโอกาส', true); return; }
  const values = new FormData(event.currentTarget);
  const numbers = Array.from({length: 4}, (_, i) => String(values.get('middle-' + i) || ''));
  if (numbers.some(number => !data.teamNumbers?.[number]) || new Set(numbers).size !== 4) {
    status('middle-schools-status', 'เลือกโรงเรียนขยายโอกาสให้ครบ 4 โรงเรียนและไม่ซ้ำกัน', true); return;
  }
  busy = true;
  const button = byId('save-middle-schools'); button.disabled = true;
  byId('middle-school-fields').inert = true;
  try {
    await saveMiddleSchools(key, {numbers});
    data = await readSports(key); middleDirty = false; render();
    status('middle-schools-status', 'บันทึกแล้ว รายชื่อและโลโก้ทุกรายการมัธยมใช้เฉพาะ 4 โรงเรียนนี้');
  } catch (error) { status('middle-schools-status', error.message, true); }
  finally { busy = false; button.disabled = false; byId('middle-school-fields').inert = false; }
});

document.addEventListener('error', handleSchoolLogoError, true);

byId('organizer-overview').addEventListener('click',event=>{
  const view=event.target.closest('[data-open-view]');
  if(view&&!busy){for(const field of [dayFilter,sportFilter,levelFilter,typeFilter,roundFilter,publishedFilter,scoreStatusFilter])field.value='';matchSearch.value='';if(view.dataset.openView==='results')scoreStatusFilter.value='pending';selectWorkspace(view.dataset.openView);return;}
  const score=event.target.closest('[data-overview-score]');
  if(score&&!busy){const match=data.matches.find(m=>m.id===score.dataset.overviewScore);if(match)edit(match,true);}
});
byId('list-pagination').addEventListener('click',event=>{
  const button=event.target.closest('[data-list-page]');if(!button)return;
  listPage=Number(button.dataset.listPage);render();byId('results-title').scrollIntoView({block:'start'});
});
document.querySelectorAll('[data-list-layout]').forEach(button=>button.addEventListener('click',()=>{listLayout=button.dataset.listLayout;render();}));
byId('export-schedule').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([scheduleCsv(visibleMatches(),data.fields)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='naklang3-competition.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
byId('print-schedule').addEventListener('click',()=>{
  const matches=visibleMatches();byId('print-report').innerHTML='<h1>กีฬานักเรียน นากลาง 3 · โปรแกรมการแข่งขัน</h1><p>รายการที่ตรงกับตัวกรอง '+matches.length+' คู่</p>'+matchReport(matches,data.fields);
  window.print();
});


let settingsPage='registry';
function showSettingsPage(page){settingsPage=page;const panels={registry:'team-numbers-panel',joint:'joint-settings-panel',middle:'middle-settings-panel',draw:'draw-settings-panel'};for(const [key,id] of Object.entries(panels))byId(id).hidden=key!==page;document.querySelectorAll('[data-settings-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.settingsPage===page)));}
document.querySelectorAll('[data-settings-page]').forEach(b=>b.addEventListener('click',()=>showSettingsPage(b.dataset.settingsPage)));
showSettingsPage(settingsPage);
