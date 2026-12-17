import {createAthleticsView} from './athletics.js?v=4';
import {assignReferees} from './referees.js?v=20261217-4';
import {matchReport, scheduleCsv} from './competition-report.js?v=20261217-referees';
import {showSimulationNotice} from './simulation-notice.js?v=20261124-score-test';
import {schoolNameMarkup, handleSchoolLogoError, splitSchoolNames} from './school-label.js?v=20261203-primary-petanque';
import {knockoutMarkup} from './knockout.js?v=20261217-referees';
import {readSports} from './sports-api.js?v=20261123-random-draw';
import {
  SPORTS, LEVELS, levelName, TYPES, STAGES, DAYS, escapeHtml as esc, hasScore, duration,
  minutes, clock, ordered, fieldName, standings, usesSets,
} from './sports-data.js?v=20261203-primary-petanque';

const content = document.getElementById('competition-content');
const search = document.getElementById('team-search');
const status = document.getElementById('sync');
const error = document.getElementById('connection-error');
const sports = Object.keys(SPORTS);
const sportTitle = sport => sport === 'athletics' ? 'กรีฑา' : SPORTS[sport];
const athletics = createAthleticsView();
const routes = ['home', 'schedule', 'results', 'standings', 'knockout', 'schools', 'venues'];
const sportTabs = {schedule: 'โปรแกรมแข่ง', results: 'ผลการแข่งขัน', teams: 'ทีมและสาย', knockout: 'รอบ 4 ทีมและรอบชิง'};
const icons = {football: '⚽', volleyball: '🏐', takraw: '', petanque: '', athletics: '🏃'};
let data;
let refereeAssignments = new Map();

function refereeMarkup(match) {
  const entry = refereeAssignments.get(match.id);
  if (!entry) return '';
  const text = ['กรรมการ', entry.label, entry.names.join(' · '), entry.status].filter(Boolean).join(' · ');
  return '<p class="match-referees">' + esc(text) + '</p>';
}
let pending = false;

function readRoute() {
  const [path, query] = location.hash.slice(1).split('?');
  const [page, sport, subsection, division, divisionTab] = path.split('/');
  const params = new URLSearchParams(query);
  const dedicated = page === 'sport' && Object.hasOwn(LEVELS, subsection) && Object.hasOwn(TYPES, division);
  const tab = dedicated ? divisionTab : subsection;
  const validSport = sports.includes(sport) || sport === 'athletics';
  return {
    page: page === 'sport' && validSport ? 'sport' : routes.includes(page) ? page : 'home',
    sport: validSport ? sport : sports.includes(params.get('sport')) ? params.get('sport') : '',
    tab: Object.hasOwn(sportTabs, tab) ? tab : 'schedule',
    pageNumber: Math.max(1, Math.min(9999, Number(params.get('p')) || 1)),
    group: params.get('group') || '', round: params.get('round') || 'semi',
    viewAll: params.get('view') === 'all' || (!sport && params.get('view') !== 'sports' && ['schedule','results'].includes(page)), feed: params.get('feed') === 'results' ? 'results' : 'schedule',
    day: params.get('day') === '0' ? '0' :
      Object.hasOwn(DAYS, params.get('day')) ? params.get('day') : (page === 'results' || (page === 'schedule' && params.get('q')) || tab === 'results' ? '0' : '1'),
    dedicated,
    level: dedicated ? subsection : Object.hasOwn(LEVELS, params.get('level')) ? params.get('level') : '',
    type: dedicated ? division : Object.hasOwn(TYPES, params.get('type')) ? params.get('type') : '',
    query: (params.get('q') || '').slice(0, 100).trim(),
    school: (params.get('school') || '').slice(0, 100).trim(),
  };
}

function link(page, state = {}) {
  const division = page === 'sport' && state.dedicated ? state.level + '/' + state.type + '/' : '';
  const path = page === 'sport' ? 'sport/' + state.sport + '/' + division + (state.tab || 'schedule') : page;
  const params = new URLSearchParams();
  if (state.day) params.set('day', state.day);
  if (state.pageNumber > 1) params.set('p', state.pageNumber);
  if (state.viewAll) params.set('view', 'all');
  for (const key of ['group', 'round', 'feed']) if (state[key]) params.set(key, state[key]);
  if (state.sport && page !== 'sport' && page !== 'home') params.set('sport', state.sport);
  for (const key of ['level', 'type']) if (!division && state[key]) params.set(key, state[key]);
  if (state.query) params.set('q', state.query);
  if (page === 'schools' && state.school) params.set('school', state.school);
  return '#' + path + (params.size ? '?' + params : '');
}

function sportIcon(sport) {
  return '<span class="sport-icon ' + sport + '" aria-hidden="true">' + icons[sport] + '</span>';
}

function sportNav(active = '', tab = 'schedule') {
  return '<nav class="sport-nav" aria-label="เลือกชนิดกีฬา">' + sports.map(sport =>
    '<a class="sport-link ' + sport + '" href="' + esc(link('sport', {sport, tab})) + '"' +
    (active === sport ? ' aria-current="page"' : '') + '>' + sportIcon(sport) +
    '<span>' + SPORTS[sport] + '</span><span class="arrow" aria-hidden="true">›</span></a>').join('') +
    '<a class="sport-link athletics" href="#sport/athletics/schedule"' +
    (active === 'athletics' ? ' aria-current="page"' : '') +
    '><span class="sport-icon" aria-hidden="true">🏃</span><span>กรีฑา</span><span class="arrow" aria-hidden="true">›</span></a></nav>';
}

function dayNav(route, all = false) {
  if(!data.matches.some(m=>m.day&&m.start))return '<p class="muted">รอกำหนดวันและเวลาแข่งขัน</p>';
  const days = all ? {'0': 'ทุกวัน', ...DAYS} : DAYS;
  return '<nav class="day-nav" aria-label="วันแข่งขัน">' + Object.entries(days).map(([day, label]) => {
    const target = link(route.page, {...route, day, pageNumber: 1});
    return '<a class="pill" href="' + esc(target) + '"' + (day === route.day ? ' aria-current="true"' : '') + '>' + label + '</a>';
  }).join('') + '</nav>';
}

function heading(title, description = '') {
  return '<div class="page-heading"><h1>' + esc(title) + '</h1>' +
    (description ? '<p>' + esc(description) + '</p>' : '') + '</div>';
}

function empty(message, action = '') {
  return '<div class="empty"><p>' + esc(message) + '</p>' + action + '</div>';
}

function badge(sport) {
  return '<span class="sport-badge">' + sportIcon(sport) + SPORTS[sport] + '</span>';
}

function seasonLabel(match) {
  return levelName(match.level,match.sport) + TYPES[match.type] + ' · ' +
    (match.group ? 'สาย ' + match.group : STAGES[match.stage]);
}

function signed(value) {
  return value > 0 ? '+' + value : value < 0 ? '−' + Math.abs(value) : '0';
}

function schoolName(name) {
  return schoolNameMarkup(name, data.schoolLogos || {});
}

function matchup(match, scored) {
  const scores = scored ? '<span class="score" role="img" aria-label="คะแนน ' + esc(match.homeScore) + ' ต่อ ' +
    esc(match.awayScore) + '">' + esc(match.homeScore) + '<span aria-hidden="true">–</span>' + esc(match.awayScore) + (usesSets(match.sport) ? '<small aria-hidden="true">เซต</small>' : '') + '</span>' :
    '<span class="versus">พบ</span>';
  return '<div class="matchup"><strong class="team' + (match.winnerSide === 'home' ? ' winner' : '') +
    '">' + schoolName(match.home) + '</strong>' + scores + '<strong class="team' +
    (match.winnerSide === 'away' ? ' winner' : '') + '">' + schoolName(match.away) + '</strong></div>';
}

function fixture(match) { return matchReport([match],data.fields,{logos:data.schoolLogos, refereeMarkup}); }

function position(a, b) {
  return Object.keys(LEVELS).indexOf(a.match.level) - Object.keys(LEVELS).indexOf(b.match.level) ||
    Object.keys(TYPES).indexOf(a.match.type) - Object.keys(TYPES).indexOf(b.match.type) ||
    a.match.group.localeCompare(b.match.group);
}

function groupCards(matches, sport, compact = false, additionalGroups = []) {
  const groups = [...standings(matches, sport), ...additionalGroups].sort(position);
  if (!groups.length) return empty('ยังไม่มีรายชื่อทีมในรายการนี้');
  const [forLabel, againstLabel] = sport === 'football' ? ['ประตูได้', 'ประตูเสีย'] :
    usesSets(sport) ? ['เซตได้', 'เซตเสีย'] : ['แต้มได้', 'แต้มเสีย'];
  const visible = compact ? [groups.find(group => group.rows.some(row => row.played)) || groups[0]] : groups;
  return '<div class="group-grid' + (compact ? '' : ' standings-groups') + '">' + visible.map(({match, rows}) => {
    const showTable = !compact || rows.some(row => row.played);
    const showSetPoints = !compact && usesSets(sport);
    const title = levelName(match.level,match.sport) + TYPES[match.type] + ' · ' +
      (match.group ? 'สาย ' + match.group : 'พบกันหมด');
    const label = compact ? SPORTS[sport] + ' · ' + title : title;
    return '<section class="group-card ' + sport + '"><h3>' + esc(label) + '</h3>' + (showTable ?
      '<div class="table-scroll" tabindex="0" role="region" aria-label="เลื่อนดูตารางคะแนน"><table aria-label="' + esc(label) + '"><thead><tr><th scope="col">อันดับ</th>' +
      '<th scope="col">ทีม</th><th scope="col">แข่ง</th><th scope="col">ชนะ</th>' +
      (compact ? '' : '<th scope="col">เสมอ</th><th scope="col">แพ้</th>') +
      '<th scope="col">' + forLabel + '</th><th scope="col">' + againstLabel + '</th><th scope="col">ผลต่าง</th>' +
      (showSetPoints ? '<th scope="col">แต้มได้</th><th scope="col">แต้มเสีย</th>' : '') +
      '<th scope="col">คะแนน</th></tr></thead><tbody>' +
      rows.map(row => '<tr><td>' + (row.played ? row.rank : '–') + '</td><th scope="row">' + schoolName(row.name) +
        '</th><td>' + row.played + '</td><td>' + row.wins + '</td>' +
        (compact ? '' : '<td>' + row.ties + '</td><td>' + row.losses + '</td>') +
        '<td>' + row.goals + '</td><td>' + (row.goals - row.difference) + '</td><td>' +
        signed(row.difference) + '</td>' +
        (showSetPoints ? '<td>' + (row.setMatches ? row.setPoints : '–') + '</td><td>' +
          (row.setMatches ? row.setAgainst : '–') + '</td>' : '') + '<td><strong>' + row.points + '</strong></td></tr>').join('') + '</tbody></table></div><div class="mobile-standings">' + rows.map(row => '<article><div class="standing-team"><b>' + (row.played ? row.rank : '–') + '</b>' + schoolName(row.name) + '<strong>' + row.points + '<small>คะแนน</small></strong></div><dl>' + [['แข่ง',row.played],['ชนะ',row.wins],['เสมอ',row.ties],['แพ้',row.losses],[forLabel,row.goals],[againstLabel,row.goals-row.difference],['ผลต่าง',signed(row.difference)],...(showSetPoints ? [['แต้มได้',row.setMatches ? row.setPoints : '–'],['แต้มเสีย',row.setMatches ? row.setAgainst : '–']] : [])].map(([label,value]) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('') + '</dl></article>').join('') + '</div>' :
      '<ul class="team-list">' + rows.map(row => '<li>' + schoolName(row.name) + '</li>').join('') + '</ul>') + '</section>';
  }).join('') + '</div>';
}

function qualifiers(route) {
  const rows = (data.qualifiers || []).filter(row => row.sport === route.sport &&
    (!route.level || route.level === row.level) && (!route.type || route.type === row.type));
  return rows.length ? '<section class="qualifiers"><h2>รองแชมป์สายผลงานดีที่สุด</h2><ul>' + rows.map(row =>
    '<li>' + esc(levelName(row.level,row.sport) + TYPES[row.type]) + ' · ' +
    (row.pendingTie ? 'รอผลตัดสินอันดับ' : esc(row.team) + ' (สาย ' + esc(row.group) + ')') + '</li>').join('') +
    '</ul></section>' : '';
}

function homepage(route) {
  const matches=ordered(data.matches);
  const results=route.feed==='results';
  const scores=matches.filter(hasScore);
  const preview=(results?scores.slice().reverse():matches.filter(m=>!m.day||String(m.day)===route.day)).slice(0,2);
  const destination=link(results?'results':'schedule',{viewAll:true,day:results?'0':route.day});
  const shortcuts=[['#schools','ผลรายโรงเรียน','🏫','schools'],['#venues','สนามแข่งขัน','📍','venues']];
  return '<section class="welcome"><div><h1>กีฬานักเรียน<br>นากลาง 3</h1><p>ปีการศึกษา 2569</p><div class="welcome-actions"><a class="button" href="#schedule?view=sports">โปรแกรม ผล และตารางคะแนน</a></div></div></section>'+
    '<div class="pastel-dashboard"><section class="panel pastel-feed" aria-label="โปรแกรมและผลการแข่งขัน">'+
    '<nav class="feed-tabs" aria-label="เลือกข้อมูลหน้าแรก">'+[['schedule','โปรแกรมแข่ง'],['results','ผลล่าสุด']].map(([feed,label])=>
      '<a href="'+esc(link('home',{...route,feed}))+'"'+(route.feed===feed?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>'+
    (results?'':dayNav(route))+'<div class="preview-fixtures">'+(preview.length?preview.map(m=>fixture(m)).join(''):
      empty(results?'ยังไม่มีผลการแข่งขัน':'ยังไม่มีคู่แข่งขันในวันที่เลือก'))+'</div>'+
    '<a class="button view-more" href="'+esc(destination)+'">'+(results?'ดูผลทั้งหมด':'ดูโปรแกรมทั้งหมด')+'</a></section>'+
    '<aside class="pastel-side"><section class="panel pastel-sports"><h2>เลือกกีฬา</h2>'+sportNav()+'</section>'+
    '<section class="panel pastel-links"><h2>ข้อมูลการแข่งขัน</h2><div>'+shortcuts.map(([href,label,icon,tone])=>
      '<a class="pastel-shortcut '+tone+'" href="'+href+'"><span class="pastel-shortcut-icon" aria-hidden="true">'+icon+'</span><span>'+esc(label)+'</span><span class="pastel-shortcut-arrow" aria-hidden="true">›</span></a>').join('')+'</div></section></aside></div>';
}

function eventPicker(route) {
  const tab = route.page === 'sport' ? route.tab : ({standings:'teams'}[route.page] || route.page);
  if (!route.sport) return heading({schedule:'โปรแกรม ผล และตารางคะแนน',results:'ดูผลการแข่งขัน',standings:'ดูตารางคะแนน',knockout:'รอบรองฯ และรอบชิง'}[route.page] || 'เลือกกีฬา', 'เลือกกีฬาที่ต้องการดู') + sportNav('',tab) +
    (['schedule','results'].includes(route.page) ? '<a class="button related-link" href="' + esc(link(route.page,{...route,viewAll:true})) + '">ดู' + (route.page === 'schedule' ? 'โปรแกรมรวมทุกกีฬา' : 'ผลรวมทุกกีฬา') + ' →</a>' : '');
  return heading(sportTitle(route.sport), 'เลือกรุ่นและประเภทที่ต้องการติดตาม') + '<div class="event-grid">' + Object.entries(LEVELS).map(([level]) => {
    const label=levelName(level,route.sport);
    const types = Object.keys(TYPES).filter(type => route.sport === 'athletics' || data.matches.some(m => m.sport === route.sport && m.level === level && m.type === type));
    return types.length ? '<section class="event-choice"><h2>' + label + '</h2><div>' + types.map(type => '<a class="button" href="' + esc(link('sport',{sport:route.sport,level,type,tab,dedicated:true})) + '">' + TYPES[type] + ' →</a>').join('') + '</div></section>' : '';
  }).join('') + '</div><a class="button related-link" href="' + esc(link(route.page === 'sport' ? 'schedule' : route.page)) + '">← เปลี่ยนกีฬา</a>';
}

function pageSlice(items, route, renderer) {
  const size = 6, pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.max(1, Math.min(pages, Math.floor(route.pageNumber || 1)));
  const body = renderer(items.slice((current - 1) * size, current * size));
  return '<p class="list-count">' + items.length + ' รายการ · หน้า ' + current + ' / ' + pages + '</p>' + body + (pages > 1 ? '<nav class="pagination" aria-label="หน้ารายการ">' +
    (current > 1 ? '<a class="button" href="' + esc(link(route.page,{...route,pageNumber:current-1})) + '">← ก่อนหน้า</a>' : '<span></span>') +
    '<span>' + current + ' / ' + pages + '</span>' + (current < pages ? '<a class="button" href="' + esc(link(route.page,{...route,pageNumber:current+1})) + '">ถัดไป →</a>' : '<span></span>') + '</nav>' : '');
}

function filtered(route) {
  return data.matches.filter(match => (!route.sport || match.sport === route.sport) &&
    (!route.level || match.level === route.level) && (!route.type || match.type === route.type));
}

function matchFilters(route) {
  if(route.dedicated)return '';
  const select=(name,label,choices)=>'<label>'+label+'<select id="'+name+'" name="'+name+'"><option value="">ทั้งหมด</option>'+
    Object.entries(choices).map(([key,value])=>'<option value="'+esc(key)+'"'+(route[name]===key?' selected':'')+'>'+esc(value)+'</option>').join('')+'</select></label>';
  const active=route.sport||route.level||route.type||route.query;
  return '<div class="match-filter-bar" aria-label="กรองคู่แข่งขัน">'+select('sport','กีฬา',SPORTS)+select('level','รุ่น',LEVELS)+select('type','ประเภท',TYPES)+
    (active?'<a class="button" href="'+esc(link(route.page,{day:route.day,viewAll:true}))+'">ล้างตัวกรอง</a>':'')+'</div>';
}

function schedule(route) {
  if (!route.dedicated && !route.viewAll && !route.query) return eventPicker(route);
  if (route.dedicated && !route.query && hasEliminationRounds(filtered(route))) {
    const matches = filtered(route);
    return knockoutPage(route) + reportTools(matches.length);
  }
  const query = route.query.toLocaleLowerCase('th');
  const matches = ordered(filtered(route).filter(m => (!m.day || route.day === '0' || String(m.day) === route.day) && (!query || [m.home,m.away,m.id].some(v => String(v).toLocaleLowerCase('th').includes(query)))));
  return (route.page === 'sport' ? '' : heading(route.query ? 'ผลค้นหา “' + route.query + '”' : 'โปรแกรมรวมทุกกีฬา')) + dayNav(route,true) + matchFilters(route) + reportTools(matches.length) +
    (matches.length ? pageSlice(matches,route,rows => '<div class="match-list">' + rows.map(m => fixture(m)).join('') + '</div>') : empty('ไม่มีโปรแกรมตามวันที่เลือก'));
}

function reportTools(count) {
  return count ? '<div class="viewer-report-tools"><span>แสดงชื่อทีม ผล และเวลาแข่งขัน</span><div><button class="button" type="button" data-viewer-print>พิมพ์รายการ</button><button class="button" type="button" data-viewer-export>ดาวน์โหลด CSV</button></div></div>' : '';
}
function reportMatches(route) {
  const scores=route.page==='results'||route.tab==='results';
  const query=route.query.toLocaleLowerCase('th');
  return ordered(filtered(route).filter(m=>(!m.day||route.day==='0'||String(m.day)===route.day)&&(!scores||hasScore(m))&&(!query||[m.home,m.away,m.id].some(v=>String(v).toLocaleLowerCase('th').includes(query)))));
}

function results(route) {
  if (!route.dedicated && !route.viewAll) return eventPicker(route);
  const scores = reportMatches(route).reverse();
  return (route.page === 'sport' ? '' : heading('ผลรวมทุกกีฬา')) + dayNav(route,true) + matchFilters(route) + reportTools(scores.length) + (scores.length ? pageSlice(scores,route,rows => '<div class="match-list">' + rows.map(m => fixture(m)).join('') + '</div>') : empty('ยังไม่มีผลในวันที่เลือก'));
}

function teamPage(route) {
  if (!route.dedicated) return eventPicker(route);
  const matches = filtered(route);
  const byeMatch=matches.find(m=>['FKB-06','FKG-04'].includes(m.id)&&m.stage==='quarter');
  const byeTeam=byeMatch?.away,byeGroup=byeMatch?.id==='FKG-04'?'B':'D';
  const groups = [...new Set([...matches.filter(m => ['group','league'].includes(m.stage)).map(m => m.group || 'league'),...(byeTeam?[byeGroup]:[])])].sort();
  const group = groups.includes(route.group) ? route.group : groups[0];
  const nav = groups.length > 1 ? '<nav class="group-tabs" aria-label="เลือกสาย">' + groups.map(g => '<a class="pill" href="' + esc(link(route.page,{...route,group:g})) + '"' + (g === group ? ' aria-current="page"' : '') + '>สาย ' + esc(g) + '</a>').join('') + '</nav>' : '';
  const singleGroup=group===byeGroup&&byeTeam?[{match:{...byeMatch,group:byeGroup},rows:[{name:byeTeam,rank:1,played:0,wins:0,ties:0,losses:0,goals:0,difference:0,points:0,setPoints:0,setAgainst:0,setMatches:0}]}]:[];
  const cards=groupCards(matches.filter(m => (m.group || 'league') === group && ['group','league'].includes(m.stage)),route.sport,false,singleGroup);
  return nav + cards + qualifiers(route);
}

function hasEliminationRounds(matches) {
  return matches.some(match => ['quarter','semi','third','final'].includes(match.stage));
}

function usesUnifiedBracket(route) {
  return route.dedicated && !route.query && hasEliminationRounds(filtered(route));
}

function knockoutPage(route) {
  if (!route.dedicated) return eventPicker(route);
  const games = filtered(route);
  if (!hasEliminationRounds(games)) return empty('รายการนี้แข่งขันแบบพบกันหมด ดูอันดับได้ที่ตารางคะแนน', '<a class="button" href="' + esc(link('sport',{...route,tab:'teams'})) + '">ดูตารางคะแนน</a>');
  return knockoutMarkup(games, data.fields, {schoolName, qualifiers: data.qualifiers || [], fullBracket: true, refereeMarkup});
}

function sportPage(route) {
  if (!route.dedicated) return eventPicker(route);
  const header = '<a class="button back-link" href="' + esc(link('sport',{sport:route.sport,tab:route.tab})) + '">← เปลี่ยนรุ่น / ประเภท</a><div class="sport-heading ' + route.sport + '">' + sportIcon(route.sport) + '<div><p>' + sportTitle(route.sport) + '</p><h1>' + levelName(route.level,route.sport) + ' · ' + TYPES[route.type] + '</h1></div></div>';
  if (route.sport === 'athletics') return header + '<div id="athletics-viewer"></div>';
  if (usesUnifiedBracket(route)) return header + knockoutPage(route) + reportTools(filtered(route).length);
  return header + '<nav class="sport-tabs" aria-label="ข้อมูลรายการ">' + Object.entries({...sportTabs,teams:'ตารางคะแนน',knockout:'รอบรองฯ / ชิง'}).map(([tab,label]) => '<a href="' + esc(link('sport',{...route,tab,day:tab === 'results' ? '0' : '1',pageNumber:1})) + '"' + (tab === route.tab ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') + '</nav>' + {schedule,results,teams:teamPage,knockout:knockoutPage}[route.tab](route);
}

function schoolMatch(match, school) {
  const home = participates(match.home, school);
  const side = home ? 'home' : 'away';
  const own = Number(home ? match.homeScore : match.awayScore);
  const against = Number(home ? match.awayScore : match.homeScore);
  const outcome = match.winnerSide ? (match.winnerSide === side ? 'win' : 'loss') :
    own > against ? 'win' : own < against ? 'loss' : 'draw';
  return {match, own, against, outcome, opponent: home ? match.away : match.home};
}

function schoolStats(games) {
  const counts = {win: 0, draw: 0, loss: 0};
  for (const game of games) counts[game.outcome]++;
  return counts;
}

function participates(team, school) { return team === school || splitSchoolNames(team).includes(school); }

function schoolsPage(route) {
  const schools = [...new Set(data.matches.filter(m => m.ready !== false).flatMap(m => [m.home,m.away]).flatMap(n => splitSchoolNames(n)))].filter(n => n.startsWith('โรงเรียน')).sort((a,b) => a.localeCompare(b,'th'));
  if (!schools.length) schools.push(...data.schools);
  const active = schools.includes(route.school) ? route.school : '';
  if (!active) return heading('ส่งใจให้โรงเรียนของคุณ','เลือกโรงเรียนเพื่อดูผลจากทุกกีฬา') + '<div class="school-directory">' + schools.map(name => '<a href="' + esc(link('schools',{school:name})) + '">' + schoolName(name) + '<span aria-hidden="true">→</span></a>').join('') + '</div>';
  const all = ordered(data.matches.filter(m => participates(m.home,active) || participates(m.away,active)));
  const games = all.filter(hasScore).reverse().map(m => schoolMatch(m,active));
  const stats = schoolStats(games);
  const visible = games.filter(g => !route.sport || g.match.sport === route.sport);
  return '<a class="button back-link" href="#schools">← เปลี่ยนโรงเรียน</a><h1 class="selected-school">' + schoolName(active) + '</h1><div class="school-summary"><span>แข่ง <b>' + games.length + '</b></span><span>ชนะ <b>' + stats.win + '</b></span><span>เสมอ <b>' + stats.draw + '</b></span><span>แพ้ <b>' + stats.loss + '</b></span></div>' +
    '<a class="button related-link" href="' + esc(link('schedule',{query:active,day:'0',viewAll:true})) + '">ดูโปรแกรมโรงเรียน →</a><nav class="group-tabs" aria-label="ผลแยกกีฬา">' + [['','ทุกกีฬา'],...Object.entries(SPORTS)].map(([sport,label]) => '<a class="pill" href="' + esc(link('schools',{school:active,sport})) + '"' + (route.sport === sport ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') + '</nav>' +
    (visible.length ? pageSlice(visible,route,rows => '<div class="match-list">' + rows.map(g => fixture(g.match)).join('') + '</div>') : empty('ยังไม่มีผลการแข่งขันในส่วนนี้'));
}

function venues() {
  return heading('โรงเรียนและสนาม') + '<div class="directory"><section class="group-card"><h2>โรงเรียนในเครือข่าย</h2>' +
    '<ul class="team-list">' + data.schools.map(name => '<li><a href="' + esc(link('schools', {school: name})) +
      '">' + schoolName(name) + '</a></li>').join('') +
    '</ul></section><section class="group-card"><h2>สนามแข่งขัน</h2><ul class="venue-list">' +
    data.fields.map(field => '<li>' + badge(field.sport) + '<div><strong>' + esc(field.name) + '</strong><small>' +
      esc(field.levels.split(',').map(level => levelName(level,field.sport)).filter(Boolean).join(' · ')) + '</small></div></li>').join('') +
    '</ul></section></div>';
}

function render(syncSearch = true) {
  showSimulationNotice(data, content);
  const route = readRoute();
  const athleticsPage = route.page === 'sport' && route.sport === 'athletics';
  if (!athleticsPage) athletics.close();
  document.body.dataset.page = route.page;
  document.body.classList.toggle('kg-bracket-page', Boolean(data && usesUnifiedBracket(route)));
  if (syncSearch) search.elements.query.value = route.query;
  const menuPage = ['sport','schedule','results','standings','knockout'].includes(route.page) ? 'schedule' : route.page;
  document.querySelectorAll('.main-nav a').forEach(item => {
    if (item.hash.split('?')[0] === '#' + menuPage) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  if (athleticsPage) {
    if (!route.dedicated) {
      athletics.close();
      content.innerHTML = eventPicker(route);
    } else {
      const division = route.level + ':' + route.type;
      if (content.dataset.athleticsDivision !== division || !content.querySelector('#athletics-viewer')) {
        content.innerHTML = sportPage(route);
        content.dataset.athleticsDivision = division;
      }
      athletics.open(content.querySelector('#athletics-viewer'), '', {level: route.level, type: route.type});
    }
  } else if (data) {
    content.innerHTML = {home: homepage, schedule, results, standings: teamPage, knockout: knockoutPage, schools: schoolsPage, venues, sport: sportPage}[route.page](route);
    connectGroupSlots();
  }
}

let bracketObserver;
function connectGroupSlots() {
  bracketObserver?.disconnect();
  const draw = content.querySelector('.kg-bracket-draw');
  if (!draw) return;
  const svg = draw.querySelector('.kg-group-links');
  const sources = [...draw.querySelectorAll('[data-kg-feed]')];
  const targets = new Map([...draw.querySelectorAll('[data-kg-slot]')].map(node => [node.dataset.kgSlot, node]));
  const cards = [...draw.querySelectorAll('.kg-bracket-rows .kg-bracket-card')];
  const drawLinks = () => {
    const tallest = Math.max(...cards.map(card => card.offsetHeight));
    draw.style.setProperty('--half-row', Math.ceil((tallest + 22) / 2) + 'px');
    const origin = draw.getBoundingClientRect();
    svg.replaceChildren(...sources.flatMap(source => source.dataset.kgFeed.split(' ').flatMap((key, index) => {
      const target = targets.get(key);
      if (!target) return [];
      const group = source.closest('.kg-bracket-card').getBoundingClientRect();
      const start = source.getBoundingClientRect();
      const end = target.getBoundingClientRect();
      const card = target.closest('.kg-bracket-card').getBoundingClientRect();
      const x1 = group.right - origin.left;
      const y1 = start.top + start.height / 2 - origin.top;
      const x2 = card.left - origin.left;
      const y2 = end.top + end.height / 2 - origin.top;
      const rail = x1 + (x2 - x1) * (0.22 + ((y1 + index * 7) % 11) / 20);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M ${x1} ${y1} H ${rail} V ${y2} H ${x2}`);
      if (target.closest('article')?.querySelector('h4')?.textContent === 'ชิงอันดับ 3') path.classList.add('third-place-link');
      return [path];
    })));
  };
  drawLinks();
  if (typeof ResizeObserver !== 'undefined') {
    bracketObserver = new ResizeObserver(drawLinks);
    bracketObserver.observe(draw);
    cards.forEach(card => bracketObserver.observe(card));
  }
}

async function refresh() {
  if (readRoute().sport === 'athletics') athletics.refresh({quiet:true});
  if (pending) return;
  pending = true;
  try {
    const next = await readSports();
    const changed = JSON.stringify(next) !== JSON.stringify(data);
    data = next;
    if (changed) refereeAssignments = assignReferees(data.matches, duration);
    status.dataset.state = 'connected';
    status.textContent = 'อัปเดต ' + new Date().toLocaleTimeString('th-TH',
      {hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok'}) + ' น.';
    error.hidden = true;
    if (changed) {
      const bracketScroll = content.querySelector('.kg-bracket-scroll')?.scrollLeft;
      render(false);
      if (bracketScroll) content.querySelector('.kg-bracket-scroll')?.scrollTo({left: bracketScroll, behavior: 'instant'});
    }
  } catch (failure) {
    status.dataset.state = 'failed';
    status.textContent = 'เชื่อมต่อข้อมูลไม่ได้';
    document.getElementById('error-message').textContent = failure.message;
    error.hidden = false;
    if (!data) content.replaceChildren();
  } finally {
    pending = false;
  }
}

function updateFilters(next, focusSelector) {
  const url = link(next.page, next);
  history.pushState(null, '', url);
  render();
  if (focusSelector) content.querySelector(focusSelector)?.focus({preventScroll: true});
}

content.addEventListener('change', event => {
  const {name, value} = event.target;
  if (!['sport', 'level', 'type', 'school'].includes(name)) return;
  updateFilters({...readRoute(), [name]: value, pageNumber:1}, '#' + name);
});
content.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (event.target.closest('a[href="#sport-navigation"]')) {
    event.preventDefault();
    const sportsSection = document.getElementById('sport-navigation');
    sportsSection.focus({preventScroll: true});
    sportsSection.scrollIntoView();
    return;
  }
  const bracketStep = event.target.closest('[data-bracket-step]');
  if (bracketStep) {
    const scroll = bracketStep.closest('.kg-bracket').querySelector('.kg-bracket-scroll');
    const pages = scroll.querySelectorAll('.kg-bracket-panel');
    if (pages.length) {
      const page = pages[bracketStep.dataset.bracketStep === '1' ? 1 : 0];
      scroll.scrollTo({left: page.offsetLeft - pages[0].offsetLeft});
      return;
    }
    const rounds = scroll.querySelectorAll('.kg-bracket-round');
    scroll.scrollBy({left: Number(bracketStep.dataset.bracketStep) * (rounds[1].offsetLeft - rounds[0].offsetLeft)});
    return;
  }
  const day = event.target.closest('.day-nav a');
  if (!day) return;
  event.preventDefault();
  history.pushState(null, '', day.href);
  render();
  content.querySelector('.day-nav [aria-current]')?.focus({preventScroll: true});
});
window.addEventListener('hashchange', () => {
  if (['#content', '#sport-navigation'].includes(location.hash)) return;
  render();
  window.scrollTo(0, 0);
});
window.addEventListener('popstate', () => render());
search.addEventListener('submit', event => {
  event.preventDefault();
  const query = search.elements.query.value.trim();
  const target = link('schedule', {query, day: query ? '0' : '1'});
  history.pushState(null, '', target);
  render();
  document.getElementById('content').focus();
  window.scrollTo(0, 0);
});
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  document.getElementById('content').focus();
});
content.addEventListener('error', handleSchoolLogoError, true);
document.getElementById('reload').addEventListener('click', refresh);
render();
refresh();
let refreshTick = 0;
window.setInterval(() => {
  refreshTick = (refreshTick + 1) % 6;
  if (document.hidden) return;
  const route = readRoute();
  if ((data && usesUnifiedBracket(route)) || refreshTick === 0) refresh();
}, 10000);

content.addEventListener('click',event=>{
  const print=event.target.closest('[data-viewer-print]'),download=event.target.closest('[data-viewer-export]');if(!print&&!download)return;
  const route = readRoute();
  const matches = usesUnifiedBracket(route) ? ordered(filtered(route)) : reportMatches(route);
  if(print){document.getElementById('viewer-print').innerHTML='<h1>กีฬานักเรียน นากลาง 3 · รายงานการแข่งขัน</h1><p>'+matches.length+' คู่ตามที่เลือก</p>'+matchReport(matches,data.fields,{refereeMarkup});window.print();}
  else {const url=URL.createObjectURL(new Blob([scheduleCsv(matches,data.fields)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='naklang3-competition.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
});

const viewerHeader=document.querySelector('.site-header');
if(viewerHeader){
 const updateHeaderInset=()=>document.documentElement.style.setProperty('--viewer-header-height',(Math.ceil(viewerHeader.getBoundingClientRect().height)+12)+'px');
 updateHeaderInset();
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(updateHeaderInset).observe(viewerHeader);
 else window.addEventListener('resize',updateHeaderInset);
}
