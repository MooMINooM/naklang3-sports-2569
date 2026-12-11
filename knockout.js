import {SPORTS, LEVELS, levelName,scheduled,scheduleText, TYPES, DAYS, escapeHtml as esc, hasScore, ordered, fieldName, usesSets} from './sports-data.js?v=20261203-primary-petanque';

const stages = {quarter: 'รอบ 8 ทีม', semi: 'รอบรองชนะเลิศ · 4 ทีม', final: 'ชิงชนะเลิศ', third: 'ชิงอันดับ 3'};

export function knockoutMarkup(matches, fields, {admin = false, schoolName = esc, qualifiers = [], visibleStages = null, kgBoysBracket = false} = {}) {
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
        if (source?.stage === 'semi' || (kgBoysBracket && source?.stage === 'quarter')) {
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
    if (kgBoysBracket) {
      const byId = new Map(games.map(match => [match.id, match]));
      const quarter = ['FKB-04', 'FKB-05', 'FKB-06'];
      const semifinal = ['FKB-07', 'FKB-08'];
      const final = 'FKB-10';
      const third = 'FKB-09';
      const approved = quarter.every(id => !byId.has(id) || byId.get(id).stage === 'quarter') &&
        semifinal.every(id => !byId.has(id) || byId.get(id).stage === 'semi') &&
        (!byId.has(final) || byId.get(final).stage === 'final') &&
        (!byId.has(third) || byId.get(third).stage === 'third') &&
        games.every(match => [...quarter, ...semifinal, final, third].includes(match.id));
      if (approved) {
        return kgBoysMarkup(byId, {quarter, semifinal, final, third, participant, matches, schoolName});
      }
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

function kgBoysMarkup(byId, {quarter, semifinal, final, third, participant, matches, schoolName}) {
  const feeds = {
    A: {A1: quarter[0] + '-home', A2: quarter[1] + '-home'},
    B: {B1: quarter[1] + '-away', B2: quarter[0] + '-away'},
    C: {C1: 'C1-bye', C2: quarter[2] + '-home'},
    D: {D1: quarter[2] + '-away'},
  };
  const groupGames = ordered(matches.filter(match => match.stage === 'group'));

  function groupCard(group) {
    const single = group === 'D';
    const games = groupGames.filter(match => match.group === group);
    const fixture = games[0];
    const teams = single ? [byId.get(quarter[2])?.away] : [fixture?.home, fixture?.away];
    const entries = teams.map((name, index) => '<div class="kg-group-entry"><b>' + group + (index + 1) +
      '</b><span>' + (name ? schoolName(name) : 'รอเผยแพร่ชื่อโรงเรียน') + '</span>' +
      (fixture && hasScore(fixture) ? '<strong>' + esc(index === 0 ? fixture.homeScore : fixture.awayScore) + '</strong>' : '') + '</div>').join('');
    const status = fixture ? esc(scheduleText(fixture)) : single ? 'มีทีมเดียวในสาย' : 'รอเผยแพร่โปรแกรม';
    return '<article class="kg-bracket-card kg-group-card" data-kg-feed="group-' + group + '"><h4>สาย ' + group +
      '</h4><small>' + status + '</small>' + entries + '</article>';
  }

  function rankingCard(group) {
    const fixture = groupGames.find(match => match.group === group);
    const decided = fixture && hasScore(fixture);
    const winner = decided && (fixture.winnerSide || (Number(fixture.homeScore) === Number(fixture.awayScore)
      ? '' : Number(fixture.homeScore) > Number(fixture.awayScore) ? 'home' : 'away'));
    const rankedTeams = Object.entries(feeds[group]).map(([seed, target], index) => {
      const [id, side] = target.split(/-(home|away)$/);
      const destination = target === 'C1-bye' ? byId.get(semifinal[1])?.home : byId.get(id)?.[side];
      // Published downstream names also reflect the organizer's tie-break decision.
      const sideByRank = index === 0 ? winner : (winner === 'home' ? 'away' : 'home');
      const ranked = group === 'D' ? destination : winner ? fixture[sideByRank]
        : decided && [fixture.home, fixture.away].includes(destination) ? destination : '';
      return {seed, target, ranked};
    });
    const rows = rankedTeams.map(({seed, target, ranked}, index) => {
      const label = group === 'D' ? 'ทีมเดียวในสาย' : index === 0 ? 'อันดับ 1' : 'อันดับ 2';
      return '<div class="kg-group-entry" data-kg-feed="' + target + '"><b>' + seed + '</b><span>' +
        (ranked ? schoolName(ranked) : label) + '</span></div>';
    }).join('');
    const status = group === 'D' ? 'เข้ารอบ 8 ทีม' : decided && rankedTeams.some(row => !row.ranked)
      ? 'รอยืนยันอันดับ' : !decided ? 'รอผลการแข่งขัน' : '';
    return '<article class="kg-bracket-card kg-ranking-card" data-kg-slot="group-' + group + '"><h4>สาย ' +
      group + '</h4>' + rows + (status ? '<small>' + status + '</small>' : '') + '</article>';
  }

  function matchCard(id) {
    const match = byId.get(id);
    if (!match) return '<div class="kg-bracket-card kg-bracket-missing">รอเผยแพร่คู่แข่งขัน</div>';
    const scored = hasScore(match);
    const badge = scored ? 'จบการแข่งขัน' : match.ready === false ? 'รอทีม' : 'รอแข่งขัน';
    const rows = ['home', 'away'].map(side => {
      const won = scored && match.winnerSide === side;
      const lost = scored && match.winnerSide && !won;
      return '<div class="kg-bracket-team' + (lost ? ' kg-bracket-lost' : '') + '" data-kg-slot="' + id + '-' + side + '"><strong>' +
        participant(match, side) + '</strong><span class="kg-bracket-score">' +
        (scored ? esc(match[side + 'Score']) : '–') +
        '</span><span>' + (won ? '<span aria-label="ชนะ">◀</span>' : '') + '</span></div>';
    }).join('');
    return '<article class="kg-bracket-card" aria-label="' + esc(id) + '"><div class="kg-bracket-meta"><span>' +
      esc(scheduleText(match)) + '</span><span>' + badge + '</span></div>' + rows + '</article>';
  }

  const slot = (row, html) => '<div class="kg-bracket-slot" style="grid-row:' + row + ' / span 2">' + html + '</div>';
  const column = (title, html) => '<section class="kg-bracket-round"><h3>' + title +
    '</h3><div class="kg-bracket-rows">' + html + '</div></section>';
  const connector = (row, long = false) => '<div aria-hidden="true" class="kg-bracket-line' +
    (long ? ' kg-bracket-line-long' : '') + '" style="grid-row:' + row + '"></div>';
  const bye = '<article class="kg-bracket-card kg-bracket-bye" data-kg-slot="C1-bye"><div class="kg-bracket-meta">ได้บายเข้ารอบรองฯ</div><strong>' +
    (byId.has(semifinal[1]) ? participant(byId.get(semifinal[1]), 'home') : 'อันดับ 1 สาย C') + '</strong></article>';

  return '<section class="knockout-event kg-bracket"><h2>ผังน็อกเอาต์ฟุตบอลอนุบาลชาย</h2>' +
    '<div class="kg-bracket-controls" aria-label="เลื่อนดูผัง">' +
    '<button type="button" data-bracket-step="-1" aria-label="เลื่อนไปทางซ้าย">‹</button>' +
    '<button type="button" data-bracket-step="1" aria-label="เลื่อนไปทางขวา">›</button></div>' +
    '<div class="kg-bracket-scroll" tabindex="0" role="region" aria-label="ผังการแข่งขัน เลื่อนแนวนอนได้"><div class="kg-bracket-draw">' +
    column('รอบแบ่งกลุ่ม', Object.keys(feeds).map((group, i) => slot(1 + i * 2, groupCard(group))).join('')) +
    column('ผลการจัดอันดับกลุ่ม', Object.keys(feeds).map((group, i) => slot(1 + i * 2, rankingCard(group))).join('')) +
    column('รอบ 8 ทีม', slot(1, matchCard(quarter[0])) + slot(3, matchCard(quarter[1])) +
      slot(5, bye) + slot(7, matchCard(quarter[2])) + connector(2) + connector(6)) +
    column('รอบรองชนะเลิศ', slot(2, matchCard(semifinal[0])) + slot(6, matchCard(semifinal[1])) + connector(3, true)) +
    column('ชิงชนะเลิศ', slot(4, matchCard(final))) + '<svg class="kg-group-links" aria-hidden="true"></svg></div></div>' +
    (byId.has(third) ? '<section class="kg-bracket-third"><h3>ชิงอันดับ 3</h3>' + matchCard(third) + '</section>' : '') +
    '</section>';
}
