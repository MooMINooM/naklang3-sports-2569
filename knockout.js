import {SPORTS, LEVELS, levelName,scheduled,scheduleText, TYPES, DAYS, escapeHtml as esc, hasScore, ordered, fieldName, usesSets, standings, displayedScore, penaltyWinner} from './sports-data.js?v=20261222-shootout-standings';

const stages = {quarter: 'รอบ 8 ทีม', semi: 'รอบรองชนะเลิศ · 4 ทีม', final: 'ชิงชนะเลิศ', third: 'ชิงอันดับ 3'};

export function knockoutMarkup(matches, fields, {admin = false, schoolName = esc, qualifiers = [], visibleStages = null, fullBracket = false, refereeMarkup = () => ''} = {}) {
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
          if (fullBracket) round.sort((a, b) => a.id.localeCompare(b.id, 'en', {numeric: true}));
          return 'ผู้' + dependency[1] + 'รอบ' +
            (source.stage === 'quarter' ? ' 8 ทีม' : 'รองชนะเลิศ') + ' คู่ที่ ' + (fullBracket && source.stage === 'quarter' && event.sport === 'football' && event.level === 'kg'
              ? quarterSlot(round.indexOf(source), event.type === 'girls' ? 0 : 2) : round.indexOf(source) + 1);
        }
      }
      return schoolName(name);
    }
    function card(match) {
      const scored = hasScore(match);
      const score = scored ? esc(displayedScore(match, 'home')) + '–' + esc(displayedScore(match, 'away')) + (usesSets(match.sport) ? ' เซต' : '') : 'พบ';
      const state = scored ? 'จบการแข่งขัน' : match.ready === false ? 'รอทีมจากรอบก่อนหน้า' : 'รอแข่งขัน';
      return '<article class="knockout-match"><div class="knockout-meta"><span>' + esc(match.id) + '</span><span>' +
        esc(scheduleText(match)) + '</span></div><div class="knockout-teams">' +
        '<strong class="' + (match.winnerSide === 'home' ? 'knockout-winner' : '') + '">' + participant(match, 'home') +
        '</strong><span class="knockout-score">' + score + '</span><strong class="' +
        (match.winnerSide === 'away' ? 'knockout-winner' : '') + '">' + participant(match, 'away') + '</strong></div>' +
        '<p class="knockout-status">' + state + ' · ' + esc(fieldName(fields, match.field)) +
        (admin && !match.published ? ' · ฉบับร่าง' : '') + '</p>' +
        (scored && match.homeScore === match.awayScore && match.winnerSide ? '<p>' + (penaltyWinner(match) ? 'ชนะจุดโทษ' : 'ชนะในการตัดสิน') + ' · ' +
          schoolName(match[match.winnerSide]) + '</p>' : '') +
        refereeMarkup(match) + (admin ? '<div class="row-actions"><button type="button" class="primary" data-score="' + esc(match.id) + '"' +
          (match.ready === false ? ' disabled' : '') + '>' + (scored ? 'แก้ผล' : 'ลงผล') +
          '</button><button type="button" data-edit="' + esc(match.id) + '">แก้ไขคิว</button></div>' : '') + '</article>';
    }
    if (fullBracket) {
      return fullBracketMarkup(event, games, matches, schoolName, participant, refereeMarkup);
    }
    return '<section class="knockout-event"><h2>' + esc(SPORTS[event.sport] + ' · ' + levelName(event.level,event.sport) + TYPES[event.type]) +
      '</h2>' + (event.level==='middle'&&semi.length?'<p class="knockout-rule">อันดับ 1 สาย A พบอันดับ 2 สาย B · อันดับ 1 สาย B พบอันดับ 2 สาย A</p>':quarterFormat||leagueFormat?'':'<p class="knockout-rule">แชมป์สาย A, B, C และรองแชมป์สายผลงานดีที่สุดเข้ารอบ 4 ทีม</p>') +
      (pendingTie ? '<p class="knockout-pending">รอกรรมการตัดสินอันดับที่สถิติเท่ากัน</p>' : '') +
      '<div class="knockout-grid' + (visibleStages?.length === 1 ? ' single-round' : '') + '">' + Object.entries(stages).filter(([stage]) => (stage!=='quarter'||quarterFormat)&&(stage!=='semi'||!leagueFormat)&&(!visibleStages || visibleStages.includes(stage))).map(([stage, title]) => {
        const rows = games.filter(match => match.stage === stage);
        const byeLabel = event.type === 'boys' ? 'อันดับ 1 สาย C' : 'อันดับ 1 สาย A';
        const byeTeam = event.sport === 'football' && event.level === 'kg' && semi.flatMap(match =>
          ['home', 'away'].filter(side => (match[side === 'home' ? 'rawHome' : 'rawAway'] ?? match[side]) === byeLabel)
            .map(side => match[side]))[0];
        const bye=quarterFormat&&stage==='quarter'&&byeTeam?'<article class="knockout-match"><div class="knockout-teams"><strong>'+schoolName(byeTeam)+'</strong><span class="knockout-score">ชนะบาย</span></div></article>':'';
        return '<section class="knockout-round"><h3>' + title + '</h3>' +
          (rows.length ? rows.map(card).join('')+bye : '<p class="empty">ยังไม่มีคู่ที่เผยแพร่</p>') + '</section>';
      }).join('') + '</div></section>';
  }).join('');
}

const quarterSlot = (index, byeIndex) => index + 1 + Number(byeIndex !== -1 && index >= byeIndex);

function fullBracketMarkup(event, games, matches, schoolName, participant, refereeMarkup) {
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
  const byeIndex = byeSeed ? (kgGirls ? 0 : 2) : -1;
  const byeMatch = byeSeed && semi[0];
  const byeSide = kgBoys ? 'away' : 'home';
  if (byeMatch) seeds.set(byeSeed, [byeMatch, byeSide]);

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
    if (fixtures.length) {
      const results = fixtures.map(match => {
        const scored = hasScore(match);
        const team = (side, other) => {
          const won = scored && (match.winnerSide === side || Number(match[side + 'Score']) > Number(match[other + 'Score']));
          return '<span' + (won ? ' class="kg-fixture-winner"' : '') + '>' + schoolName(match[side]) +
            '</span><strong class="kg-bracket-score">' + (scored ? esc(displayedScore(match, side)) : '–') + '</strong>';
        };
        const sets = scored && usesSets(event.sport) && match.scoreSets?.length
          ? '<small>แต้มรายเซต ' + match.scoreSets.map(([home, away]) => esc(home) + '–' + esc(away)).join(' / ') + '</small>'
          : '';
        return '<li><small>' + esc(scheduleText(match)) + (scored && usesSets(event.sport) ? ' · ผลเป็นเซต' : '') +
          '</small><div class="kg-fixture-teams">' + team('home', 'away') + team('away', 'home') + '</div>' + sets + refereeMarkup(match) + '</li>';
      }).join('');
      return card('<h4>' + groupTitle(group) + '</h4><ul class="kg-fixture-list">' + results + '</ul>',
        feedAttr([groupKey(group)]));
    }
    const single = directSeed[0] === group ? rankedName(directSeed) : '';
    return card('<h4>' + groupTitle(group) + '</h4>' +
      (single ? '<small>มีทีมเดียวในสาย</small><div>' + schoolName(single) + '</div>' :
        '<small>รอเผยแพร่โปรแกรม</small>'), feedAttr([groupKey(group)]));
  }

  function rankingCard(group) {
    const labels = [...new Set([...pairing.flat(), ...(byeSeed ? [byeSeed] : [])])]
      .filter(seed => league || seed[0] === group).sort();
    const table = tables.get(group) || [];
    const seedFeed = seed => {
      const [match, side] = seeds.get(seed) || [];
      return seed === byeSeed ? 'bye-' + seed : match ? targetKey(match, side) : '';
    };
    if (table.length || (directSeed && group === directSeed[0] && rankedName(directSeed))) {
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
      return card('<h4>' + groupTitle(group) + '</h4><div class="kg-group-table kg-live-standings">' +
        '<table aria-label="ตารางคะแนน ' + groupTitle(group) + '"><thead><tr>' +
        ['อันดับ', 'ทีม', 'แข่ง', 'ชนะ', 'เสมอ', 'แพ้', usesSets(event.sport) ? 'เซตได้–เสีย' : 'ได้–เสีย', 'ต่าง', event.sport === 'football' ? 'แต้ม' : 'คะแนน']
          .map(label => '<th scope="col">' + label + '</th>').join('') +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>', slotAttr(groupKey(group)));
    }
    return card('<h4>' + groupTitle(group) + '</h4><small>รอเผยแพร่โปรแกรม</small>', slotAttr(groupKey(group)));
  }

  const links = new Map();
  const connect = (from, to, side) => {
    if (from && to) links.set(from.id, [...(links.get(from.id) || []), targetKey(to, side)]);
  };
  if (quarter.length) {
    const semifinalFeeds = kgGirls ? [[null,1],[0,2]] : kgBoys ? [[0,null],[1,2]] : [[0,2],[1,3]];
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
        '</strong><span class="kg-bracket-score">' + (scored ? esc(displayedScore(match, side)) : '–') +
        '</span><span>' + (won ? '<span aria-label="ชนะ">◀</span>' : '') + '</span></div>';
    }).join('');
    const sets = scored && usesSets(event.sport) && match.scoreSets?.length
      ? '<small>แต้มรายเซต ' + match.scoreSets.map(([home, away]) => esc(home) + '–' + esc(away)).join(' / ') + '</small>' : '';
    return card((title ? '<h4>' + title + '</h4>' : '') + '<div class="kg-bracket-meta"><span>' +
      esc(scheduleText(match)) + '</span><span>' + (scored ? (usesSets(event.sport) ? 'ผลเป็นเซต' : 'จบการแข่งขัน') : match.ready === false ? 'รอทีม' : 'รอแข่งขัน') +
      '</span></div>' + rows + sets + refereeMarkup(match), ' aria-label="' + esc(match.id) + '"' + feedAttr(links.get(match.id) || []));
  }

  const slot = (row, html) => '<div class="kg-bracket-slot" style="grid-row:' + row + ' / span 2">' + html + '</div>';
  const column = (title, cards) => '<section class="kg-bracket-round"><h3>' + title +
    '</h3><div class="kg-bracket-rows">' + cards.join('') + '</div></section>';
  const bye = byeSeed ? card('<h4>ช่องที่ ' + (byeIndex + 1) + '</h4><small>ได้บายเข้ารอบรองฯ</small><strong>' +
    (rankedName(byeSeed) ? schoolName(rankedName(byeSeed)) : byeSeed) + '</strong>',
    slotAttr('bye-' + byeSeed) + (byeMatch ? feedAttr([targetKey(byeMatch, byeSide)]) : '')) : '';
  const quarterCards = firstGames.map((match, index) => matchCard(match, quarter.length ? 'ช่องที่ ' + quarterSlot(index, byeIndex) : ''));
  if (bye) quarterCards.splice(byeIndex, 0, bye);

  const groupColumns = column(league ? 'รอบพบกันหมด' : 'รอบแบ่งกลุ่ม', groups.map((group, i) => slot(1 + i * 2, groupCard(group)))) +
    column(league ? 'ผลการจัดอันดับ' : 'ผลการจัดอันดับกลุ่ม', groups.map((group, i) => slot(1 + i * 2, rankingCard(group))));
  const eliminationColumns = (quarter.length ? column('รอบ 8 ทีม', quarterCards.map((html, i) => slot(1 + i * 2, html))) : '') +
    (semi.length ? column('รอบรองชนะเลิศ', semi.map((match, i) => slot(2 + i * 4, matchCard(match, quarter.length ? 'คู่ที่ ' + (i + 1) : '')))) : '') +
    column('รอบชิง', finals.map((match, i) => slot((league ? 1 : 2) + i * 4, matchCard(match, stages[match.stage]))));
  const eliminationCount = 1 + Number(quarter.length > 0) + Number(semi.length > 0);

  return '<section class="knockout-event kg-bracket"><h2>ผังน็อกเอาต์' + esc(SPORTS[event.sport] + ' · ' + levelName(event.level, event.sport) + TYPES[event.type]) + '</h2>' +
    '<div class="kg-bracket-controls kg-bracket-page-controls" aria-label="เลื่อนดูผัง">' +
    '<button type="button" data-bracket-step="-1" aria-label="ดูรอบแรกและตารางอันดับ">‹</button>' +
    '<button type="button" data-bracket-step="1" aria-label="ดูรอบน็อกเอาต์และรอบชิง">›</button></div>' +
    '<div class="kg-bracket-scroll" tabindex="0" role="region" aria-label="ผังการแข่งขัน เลื่อนแนวนอนได้"><div class="kg-bracket-draw kg-live-bracket kg-bracket-paged">' +
    '<div class="kg-bracket-panel kg-bracket-panel-groups">' + groupColumns + '</div>' +
    '<div class="kg-bracket-panel kg-bracket-panel-elimination" style="--elimination-columns:' + eliminationCount + '">' + eliminationColumns + '</div>' +
    '<svg class="kg-group-links" aria-hidden="true"></svg></div></div></section>';
}
