import {SPORTS,LEVELS, levelName,scheduled,scheduleText,TYPES,STAGES,DAYS,escapeHtml as esc,hasScore,clock,minutes,duration,fieldName,ordered,usesSets,displayedScore,penaltyWinner} from './sports-data.js?v=20261222-football-shootouts';
import {schoolNameMarkup} from './school-label.js?v=20261203-primary-petanque';

export function matchReport(matches, fields, {logos={},admin=false,refereeMarkup=()=>''}={}) {
  if (!matches.length) return '<div class="empty">ยังไม่มีคู่แข่งขันตามที่เลือก</div>';
  return '<div class="report-list">'+ordered(matches).map(m=>{
    const scored=hasScore(m), end=scheduled(m)?clock(minutes(m.start)+duration(m)):'';
    const state=scored?'จบการแข่งขัน':m.ready===false?'รอคู่แข่งขัน':'รอแข่งขัน';
    return '<article class="fixture report-row '+esc(m.sport)+'"><div class="report-when">'+(scheduled(m)?'<strong>'+esc(m.start)+'<small> น.</small></strong><span>'+esc(DAYS[m.day])+'</span><small>ถึง '+esc(end)+'</small>':'<strong>รอกำหนดเวลา</strong>')+'</div><div class="report-game"><p class="report-event">'+esc(SPORTS[m.sport]+' · '+levelName(m.level,m.sport)+TYPES[m.type])+'<span>'+esc(STAGES[m.stage])+(m.group?' · สาย '+esc(m.group):'')+'</span></p><div class="report-teams"><strong>'+schoolNameMarkup(m.home,logos)+'</strong><span class="report-score">'+(scored?esc(displayedScore(m,'home'))+'–'+esc(displayedScore(m,'away'))+(usesSets(m.sport)?'<small>เซต</small>':''):'พบ')+'</span><strong>'+schoolNameMarkup(m.away,logos)+'</strong></div><p class="report-venue">'+esc(fieldName(fields,m.field))+' · '+esc(m.id)+'</p>'+refereeMarkup(m)+'</div><div class="report-action"><span class="report-state '+(scored?'complete':'')+'">'+state+'</span>'+(admin?(m.ready!==false?'<button type="button" data-score="'+esc(m.id)+'">'+(scored?'แก้ผล':'กรอกผล')+'</button>':'')+'<button type="button" class="text-button" data-edit="'+esc(m.id)+'" aria-label="แก้ไขคิว '+esc(m.id)+'">แก้ไขคิว</button>':'')+'</div>'+ (scored&&Array.isArray(m.scoreSets)&&m.scoreSets.length?'<section class="report-sets"><h4>แต้มรายเซต</h4><p>'+m.scoreSets.map((pair,i)=>'เซต '+(i+1)+': '+pair.map(esc).join('–')).join(' · ')+'</p></section>':'')+(scored&&m.winnerSide&&m.homeScore===m.awayScore?'<p class="report-tiebreak">'+(penaltyWinner(m)?'ชนะจุดโทษ':'ชนะในการตัดสิน')+' · '+esc(m[m.winnerSide])+'</p>':'')+'</article>';
  }).join('')+'</div>';
}

export function scheduleCsv(matches, fields) {
  const cell=value=>{let text=String(value??'');if(/^[\s]*[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
  const headers=['รหัสคู่','วันแข่งขัน','เวลาเริ่ม','เวลาสิ้นสุด','กีฬา','รุ่น','ประเภท','รอบ','สาย','สนาม','ทีมที่ 1','ทีมที่ 2','ผลทีมที่ 1','ผลทีมที่ 2','สถานะ'];
  const rows=ordered(matches).map(m=>[m.id,DAYS[m.day]||'รอกำหนดเวลา',m.start,scheduled(m)?clock(minutes(m.start)+duration(m)):'',SPORTS[m.sport],levelName(m.level,m.sport),TYPES[m.type],STAGES[m.stage],m.group,fieldName(fields,m.field),m.home,m.away,m.homeScore,m.awayScore,hasScore(m)?'จบการแข่งขัน':m.ready===false?'รอคู่แข่งขัน':'รอแข่งขัน']);
  return '\ufeff'+[headers,...rows].map(row=>row.map(cell).join(',')).join('\r\n');
}

export function pageWindow(items,page,size=10) {
  const pages=Math.max(1,Math.ceil(items.length/size));
  const current=Math.min(pages,Math.max(1,Math.floor(Number(page)||1)));
  return {items:items.slice((current-1)*size,current*size),page:current,pages,total:items.length};
}
