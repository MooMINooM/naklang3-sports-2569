import {SPORTS, LEVELS, levelName,scheduled,scheduleText, TYPES, DAYS, escapeHtml as esc, hasScore, ordered, fieldName, usesSets, standings} from './sports-data.js?v=20261203-primary-petanque';

const stages = {quarter: 'รอบ 8 ทีม', semi: 'รอบรองชนะเลิศ · 4 ทีม', final: 'ชิงชนะเลิศ', third: 'ชิงอันดับ 3'};

export function knockoutMarkup(matches, fields, {admin = false, schoolName = esc, qualifiers = [], visibleStages = null, fullBracket = false} = {}) {
  const events = new Map();
  for (const match of ordered(matches).filter(match => Object.hasOwn(stages, match.stage))) {
    const key = [match.sport, match.level, match.type].join(':');
    if (!events.has(key)) events.set(key, []);
    events.get(key).push(match);
  }
  if (!events.size) return '<p class="empty">รายการนี้ใช้รอบพบกันหมด หรือยังไม่มีคู่รอบ 4 ทีมที่เผยแพร่</p>';
  return [...events.values()].map(games => {
    const event = games[0];
    const quarterFormat=games.some(match=>match.stage==='quarter');
    const leagueFormat=matches.some(match=>match.sport===event.sport&&match.level===event.level&&match.type===event.type&&match.stage==='league');
    const semi = games.filter(match => match.stage === 'semi');
    const pendingTie = qualifiers.some(row => row.sport === event.sport && row.level === event.level &&
      row.type === event.type && row.pendingTie);
    function participant(match, side) {
      const name = match[side];
      const labels = {
        'แชมป์สายตามประกบ¹': 'แชมป์สายที่ประกบกับรองแชมป์ดีที่สุด',
        'รองแชมป์สายผลงานดีที่สุด': 'รองแชมป์สายผลงานดีที่สุด',
        'แชมป์สายที่เหลือ 1': 'แชมป์สายอีกสาย',
        'แชมป์สายที่เหลือ 2': 'แชมป์สายที่เหลือ',
      };
      if (Object.hasOwn(labels, name)) return esc(labels[name]);
      const dependency = /^(ชนะ|แพ้) (.+)$/.exec(name);
      if (dependency) {
        const source = games.find(game => game.id === dependency[2]);
        if (source?.stage === 'semi' || (fullBracket && source?.stage === 'quarter')) {
          const round = games.filter(game => game.stage === source.stage);
          return 'ผู้' + dependency[1] + 'รอบ' +
            (source.stage === 'quarter' ? ' 8 ทีม' : 'รองชนะเลิศ') + ' คู่ที่ ' + (round.indexOf(source) + 1);
        }
      }
      return schoolName(name);
    }
    function card(match) {
      const scored = hasScore(match);
      const score = scored ? esc(match.homeScore) + '–' + esc(match.awayScore) + (usesSets(match.sport) ? ' เซต' : '') : 'พบ';
      const state = scored ? 'จบการแข่งขัน' : match.ready === false ? 'รอทีมจากรอบก่อนหน้า' : 'รอแข่งขัน';
      return '<article class="knockout-match"><div class="knockout-meta"><span>' + esc(match.id) + '</span><span>' +
        esc(scheduleText(match)) + '</span></div><div class="knockout-teams">' +
        '<strong class="' + (match.winnerSide === 'home' ? 'knockout-winner' : '') + '">' + participant(match, 'home') +
        '</strong><span class="knockout-score">' + score + '</span><strong class="' +
        (match.winnerSide === 'away' ? 'knockout-winner' : '') + '">' + participant(match, 'away') + '</strong></div>' +
        '<p class="knockout-status">' + state + ' · ' + esc(fieldName(fields, match.field)) +
        (admin && !match.published ? ' · ฉบับร่าง' : '') + '</p>' +
        (scored && match.homeScore === match.awayScore && match.winnerSide ? '<p>ชนะในการตัดสิน · ' +
          schoolName(match[match.winnerSide]) + '</p>' : '') +
        (admin ? '<div class="row-actions"><button type="button" class="primary" data-score="' + esc(match.id) + '"' +
          (match.ready === false ? ' disabled' : '') + '>' + (scored ? 'แก้ผล' : 'ลงผล') +
          '</button><button type="button" data-edit="' + esc(match.id) + '">แก้ไขคิว</button></div>' : '') + '</article>';
    }
    if (fullBracket) {
      return fullBracketMarkup(event, games, matches, schoolName, participant);
    }
    return '<section class="knockout-event"><h2>' + esc(SPORTS[event.sport] + ' · ' + levelName(event.level,event.sport) + TYPES[event.type]) +
      '</h2>' + (event.level==='middle'&&semi.length?'<p class="knockout-rule">อันดับ 1 สาย A พบอันดับ 2 สาย B · อันดับ 1 สาย B พบอันดับ 2 สาย A</p>':quarterFormat||leagueFormat?'':'<p class="knockout-rule">แชมป์สาย A, B, C และรองแชมป์สายผลงานดีที่สุดเข้ารอบ 4 ทีม</p>') +
      (pendingTie ? '<p class="knockout-pending">รอกรรมการตัดสินอันดับที่สถิติเท่ากัน</p>' : '') +
      '<div class="knockout-grid' + (visibleStages?.length === 1 ? ' single-round' : '') + '">' + Object.entries(stages).filter(([stage]) => (stage!=='quarter'||quarterFormat)&&(stage!=='semi'||!leagueFormat)&&(!visibleStages || visibleStages.includes(stage))).map(([stage, title]) => {
        const rows = games.filter(match => match.stage === stage);
        const byeTeam=games.find(match=>['FKB-08','FKG-07'].includes(match.id))?.home;
        const bye=quarterFormat&&stage==='quarter'&&byeTeam?'<article class="knockout-match"><div class="knockout-teams"><strong>'+schoolName(byeTeam)+'</strong><span class="knockout-score">ชนะบาย</span></div></article>':'';
        return '<section class="knockout-round"><h3>' + title + '</h3>' +
          (rows.length ? rows.map(card).join('')+bye : '<p class="empty">ยังไม่มีคู่ที่เผยแพร่</p>') + '</section>';
      }).join('') + '</div></section>';
  }).join('');
}

function fullBracketMarkup(event, games, matches, schoolName, participant) {
  const ids = (a, b) => a.id.localeCompare(b.id, 'en', {numeric: true});
  const byStage = stage => games.filter(game => game.stage === stage).sort(ids);
  const quarter = byStage('quarter'), semi = byStage('semi');
  const finals = [...byStage('final'), ...byStage('third')];
  const firstRound = quarter.length ? quarter : semi;
  const league = matches.some(match => match.stage === 'league');
  const kgGirls = event.level === 'kg' && event.type === 'girls';
  const kgBoys = event.sport === 'football' && event.level === 'kg' && event.type === 'boys';
  // Feed order follows the approved fixture IDs, independently of kickoff order.
  const pairing = league ? [['1','2'], ['3','4']]
    : quarter.length && kgGirls ? [['A2','B2'], ['C1','D2'], ['C2','D1']]
    : quarter.length && kgBoys ? [['A1','B2'], ['A2','B1'], ['C2','D1']]
    : quarter.length ? [['A1','B2'], ['A2','B1'], ['C1','D2'], ['C2','D1']]
    : [['A1','B2'], ['B1','A2']];
  const prefix = event.id.split('-')[0];
  const quarterStart = {VUB: 5, VUG: 7, TUB: 9, TUG: 9, PUB: 9, PUG: 9};
  const firstNumber = quarter.length ? (quarterStart[prefix] ?? (event.level === 'kg' ? 4 : 7)) : 3;
  const medalPairs = league ? ['final','third'].map(stage => finals.find(match => match.stage === stage)) : [];
  const firstGames = league ? medalPairs : pairing.map((_, index) => firstRound.find(match =>
    match.id === prefix + '-' + String(firstNumber + index).padStart(2, '0')));
  const seeds = new Map();
  pairing.forEach((pair, index) => pair.forEach((seed, side) => {
    const game = firstGames[index];
    if (game) seeds.set(seed, [game, side === 0 ? 'home' : 'away']);
  }));
  const byeSeed = quarter.length && (kgBoys || kgGirls) ? (kgBoys ? 'C1' : 'A1') : '';
  const byeMatch = semi.find(match => match.id === prefix + (kgBoys ? '-08' : '-07'));
  if (byeSeed && byeMatch) seeds.set(byeSeed, [byeMatch, 'home']);

  const groupGames = ordered(matches.filter(match => ['group','league'].includes(match.stage)));
  const groups = league ? [''] : [...new Set([...groupGames.map(match => match.group), ...pairing.flat().map(seed => seed[0])])].sort();
  const tables = new Map(standings(groupGames, event.sport).map(({match, rows}) => [match.group || '', rows]));
  const directSeed = kgGirls ? 'B2' : kgBoys ? 'D1' : '';
  const targetKey = (match, side) => match.id + '-' + side;
  const feedAttr = keys => keys.length ? ' data-kg-feed="' + esc(keys.join(' ')) + '"' : '';
  const slotAttr = key => ' data-kg-slot="' + esc(key) + '"';
  const groupKey = group => 'group-' + (group || 'league');
  const groupTitle = group => group ? 'สาย ' + group : 'พบกันหมด';
  const card = (inner, extra = '') => '<article class="kg-bracket-card"' + extra + '>' + inner + '</article>';
  const rankedName = seed => {
    const group = league ? '' : seed[0];
    const games = groupGames.filter(match => (match.group || '') === group);
    const [target, side] = seeds.get(seed) || [];
    const resolved = target?.[side];
    const rows = tables.get(group) || [];
    if (seed === directSeed && !games.length) return resolved;
    if (!games.length || !games.every(hasScore)) return '';
    if (rows.some(row => row.name === resolved)) return resolved;
    return rows.find(row => row.rank === Number(seed.at(-1)) && rows.filter(other => other.rank === row.rank).length === 1)?.name;
  };

  function groupCard(group) {
    const fixtures = groupGames.filter(match => (match.group || '') === group);
    const teams = [...new Set([...fixtures].sort(ids).flatMap(match => [match.home, match.away]))];
    const single = !teams.length && directSeed[0] === group ? rankedName(directSeed) : '';
    if (single) teams.push(single);
    if (kgBoys && fixtures.length) {
      const results = fixtures.map(match => {
        const scored = hasScore(match);
        const score = scored ? esc(match.homeScore) + '–' + esc(match.awayScore) : '–';
        const team = (side, other) => '<span' + (scored && Number(match[side + 'Score']) > Number(match[other + 'Score'])
          ? ' class="kg-fixture-winner"' : '') + '>' + schoolName(match[side]) + '</span>';
        return '<li><small>' + esc(scheduleText(match)) + '</small><div class="kg-fixture-teams">' +
          team('home', 'away') + '<strong class="kg-bracket-score">' + score + '</strong>' +
          team('away', 'home') + '</div></li>';
      }).join('');
      return card('<h4>' + groupTitle(group) + '</h4><ul class="kg-fixture-list">' + results + '</ul>',
        feedAttr([groupKey(group)]));
    }
    const teamSeeds = new Map();
    const entries = teams.map((name, index) => {
      const seed = single ? directSeed : group + (index + ((kgGirls || prefix === 'VUB') && group === 'A' ? 2 : 1));
      teamSeeds.set(name, seed);
      return '<div class="kg-group-entry"><b>' + seed + '</b><span>' + schoolName(name) + '</span></div>';
    }).join('');
    const schedule = fixtures.map(match => {
      const pairing = fixtures.length > 1 ? teamSeeds.get(match.home) + '–' + teamSeeds.get(match.away) + ' · ' : '';
      const score = hasScore(match) ? '<strong>' + esc(match.homeScore) + '–' + esc(match.awayScore) +
        (usesSets(event.sport) ? ' เซต' : '') + '</strong>' : '';
      return '<li><span>' + esc(pairing + scheduleText(match)) + '</span>' + score + '</li>';
    }).join('');
    const time = schedule ? '<ul class="kg-group-times">' + schedule + '</ul>'
      : '<small>' + (single ? 'มีทีมเดียวในสาย' : 'รอเผยแพร่โปรแกรม') + '</small>';
    return card('<header class="kg-group-heading"><h4>' + groupTitle(group) + '</h4>' + time + '</header>' +
      entries, feedAttr([groupKey(group)]));
  }

  function rankingCard(group) {
    const labels = [...new Set([...pairing.flat(), ...(byeSeed ? [byeSeed] : [])])]
      .filter(seed => league || seed[0] === group).sort();
    const table = tables.get(group) || [];
    const seedFeed = seed => {
      const [match, side] = seeds.get(seed) || [];
      return seed === byeSeed ? 'bye-' + seed : match ? targetKey(match, side) : '';
    };
    if (kgBoys && (table.length || group === directSeed[0])) {
      const single = !table.length && rankedName(directSeed);
      const available = single
        ? [{name: single, played: 0, wins: 0, ties: 0, losses: 0, goals: 0, difference: 0, points: 0}]
        : [...table];
      const positions = new Map(labels.map(seed => [Number(seed.at(-1)), rankedName(seed)]).filter(([, name]) => name));
      const ranked = available.map((_, index) => available.find(row => row.name === positions.get(index + 1)));
      const remaining = available.filter(row => !ranked.includes(row));
      const rows = ranked.map((confirmed, index) => {
        const row = confirmed || remaining.shift();
        const seed = group + (index + 1);
        return '<tr' + feedAttr(seedFeed(seed) ? [seedFeed(seed)] : []) + '><th scope="row">' +
          (index + 1) + '</th><td>' + schoolName(row.name) +
          '</td><td>' + row.played + '</td><td>' + row.wins + '</td><td>' + row.ties +
          '</td><td>' + row.losses + '</td><td>' + row.goals + '–' + (row.goals - row.difference) +
          '</td><td>' + row.difference + '</td><td><strong>' + row.points + '</strong></td></tr>';
      }).join('');
      return card('<h4>' + groupTitle(group) + '</h4><div class="kg-group-table kg-boys-standings">' +
        '<table aria-label="ตารางคะแนน ' + groupTitle(group) + '"><thead><tr>' +
        ['อันดับ', 'ทีม', 'แข่ง', 'ชนะ', 'เสมอ', 'แพ้', 'ได้–เสีย', 'ต่าง', 'แต้ม']
          .map(label => '<th scope="col">' + label + '</th>').join('') +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>', slotAttr(groupKey(group)));
    }
    const statistics = table.length ? '<details class="kg-group-table"><summary>ตารางคะแนน</summary>' +
      '<table aria-label="ตารางคะแนน ' + groupTitle(group) + '"><thead><tr><th scope="col">อันดับ</th><th scope="col">ทีม</th>' +
      '<th scope="col">แข่ง</th><th scope="col">ชนะ</th><th scope="col">' + (event.sport === 'football' ? 'แต้ม' : 'ผลต่าง') +
      '</th></tr></thead><tbody>' + table.map(row => '<tr><td>' + (row.played ? row.rank : '–') +
      '</td><td>' + schoolName(row.name) + '</td><td>' + row.played + '</td><td>' + row.wins +
      '</td><td>' + (event.sport === 'football' ? row.points : row.difference) + '</td></tr>').join('') +
      '</tbody></table></details>' : '';
    return card('<h4>' + groupTitle(group) + '</h4>' + labels.map(seed => {
      const key = seedFeed(seed);
      const name = rankedName(seed);
      return '<div class="kg-group-entry"' + feedAttr(key ? [key] : []) + '><b>' + seed +
        '</b><span>' + (name ? schoolName(name) : 'รอผลจัดอันดับ') + '</span></div>';
    }).join('') + statistics, slotAttr(groupKey(group)));
  }

  const links = new Map();
  const connect = (from, to, side) => {
    if (from && to) links.set(from.id, [...(links.get(from.id) || []), targetKey(to, side)]);
  };
  if (quarter.length) {
    const semifinalFeeds = kgGirls ? [[null,0],[1,2]] : kgBoys ? [[0,1],[null,2]] : [[0,1],[2,3]];
    semifinalFeeds.forEach((pair, index) => pair.forEach((source, side) => {
      if (source !== null) connect(firstGames[source], semi[index], side === 0 ? 'home' : 'away');
    }));
  }
  finals.forEach(final => semi.forEach((match, i) => connect(match, final, i === 0 ? 'home' : 'away')));

  function matchCard(match, title = '') {
    if (!match) return card('<small>รอเผยแพร่คู่แข่งขัน</small>');
    const scored = hasScore(match);
    const rows = ['home','away'].map(side => {
      const won = scored && match.winnerSide === side;
      const lost = scored && match.winnerSide && !won;
      return '<div class="kg-bracket-team' + (lost ? ' kg-bracket-lost' : '') + '"' +
        slotAttr(targetKey(match, side)) + '><strong>' + participant(match, side) +
        '</strong><span class="kg-bracket-score">' + (scored ? esc(match[side + 'Score']) : '–') +
        '</span><span>' + (won ? '<span aria-label="ชนะ">◀</span>' : '') + '</span></div>';
    }).join('');
    const sets = scored && usesSets(event.sport) && match.scoreSets?.length
      ? '<small>แต้มรายเซต ' + match.scoreSets.map(([home, away]) => esc(home) + '–' + esc(away)).join(' / ') + '</small>' : '';
    return card((title ? '<h4>' + title + '</h4>' : '') + '<div class="kg-bracket-meta"><span>' +
      esc(scheduleText(match)) + '</span><span>' + (scored ? (usesSets(event.sport) ? 'ผลเป็นเซต' : 'จบการแข่งขัน') : match.ready === false ? 'รอทีม' : 'รอแข่งขัน') +
      '</span></div>' + rows + sets, ' aria-label="' + esc(match.id) + '"' + feedAttr(links.get(match.id) || []));
  }

  const slot = (row, html) => '<div class="kg-bracket-slot" style="grid-row:' + row + ' / span 2">' + html + '</div>';
  const column = (title, cards) => '<section class="kg-bracket-round"><h3>' + title +
    '</h3><div class="kg-bracket-rows">' + cards.join('') + '</div></section>';
  const bye = byeSeed ? card('<small>ได้บายเข้ารอบรองฯ</small><strong>' +
    (rankedName(byeSeed) ? schoolName(rankedName(byeSeed)) : byeSeed) + '</strong>',
    slotAttr('bye-' + byeSeed) + (byeMatch ? feedAttr([targetKey(byeMatch, 'home')]) : '')) : '';
  const quarterCards = firstGames.map(match => matchCard(match));
  if (bye) quarterCards.splice(kgGirls ? 0 : 2, 0, bye);

  return '<section class="knockout-event kg-bracket"><h2>ผังน็อกเอาต์' + esc(SPORTS[event.sport] + ' · ' + levelName(event.level, event.sport) + TYPES[event.type]) + '</h2>' +
    '<div class="kg-bracket-controls" aria-label="เลื่อนดูผัง">' +
    '<button type="button" data-bracket-step="-1" aria-label="เลื่อนไปทางซ้าย">‹</button>' +
    '<button type="button" data-bracket-step="1" aria-label="เลื่อนไปทางขวา">›</button></div>' +
    '<div class="kg-bracket-scroll" tabindex="0" role="region" aria-label="ผังการแข่งขัน เลื่อนแนวนอนได้"><div class="kg-bracket-draw' + (kgBoys ? ' kg-boys-bracket' : '') + '">' +
    column(league ? 'รอบพบกันหมด' : 'รอบแบ่งกลุ่ม', groups.map((group, i) => slot(1 + i * 2, groupCard(group)))) +
    column(league ? 'ผลการจัดอันดับ' : 'ผลการจัดอันดับกลุ่ม', groups.map((group, i) => slot(1 + i * 2, rankingCard(group)))) +
    (quarter.length ? column('รอบ 8 ทีม', quarterCards.map((html, i) => slot(1 + i * 2, html))) : '') +
    (semi.length ? column('รอบรองชนะเลิศ', semi.map((match, i) => slot(2 + i * 4, matchCard(match)))) : '') +
    column('รอบชิง', finals.map((match, i) => slot((league ? 1 : 2) + i * 4, matchCard(match, stages[match.stage])))) +
    '<svg class="kg-group-links" aria-hidden="true"></svg></div></div></section>';
}
