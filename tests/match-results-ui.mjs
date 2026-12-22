import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {blank} from '../sports-data.js';
import {competition_, FIELDS, scoreMatch_, tieResult_} from '../supabase/functions/naklang3-sports/rules.js';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
const root = process.env.TEST_SITE_URL || 'http://127.0.0.1:8765';
const base = {
  level:'upper', type:'boys', day:1, start:'11:00', stage:'group', group:'A',
  home:'โรงเรียนหนึ่ง', away:'โรงเรียนสอง', homeScore:'', awayScore:'', scoreSets:[], published:true,
};
let matches = [
  {...base,id:'FUB-01',sport:'football',field:'F4'},
  {...base,id:'FUB-02',sport:'football',field:'F4',stage:'final',group:''},
  {...base,id:'VUB-01',sport:'volleyball',field:'V1'},
];
const events = matches.filter(m => m.stage === 'group').map(({sport,level,type}) => ({sport,level,type}));
const draw = new Map();
const errors = [];
const page = await browser.newPage({viewport:{width:390,height:844}});
page.on('pageerror', error => errors.push(error.message));
try {
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.route('**/functions/v1/naklang3-sports', async route => {
    const input = route.request().postDataJSON();
    if (input.action === 'save') {
      const prior = matches.find(m => m.id === input.match.id);
      const next = {...prior,...input.match};
      scoreMatch_(next, input.match, prior);
      next.tieWinner = tieResult_(next);
      matches = matches.map(m => m.id === next.id ? next : m);
      return route.fulfill({json:{value:next.id}});
    }
    return route.fulfill({json:{value:{
      ...blank, ...competition_(matches,draw,Boolean(input.key)), events, fields:FIELDS,
      formatVersion:8, version:1, canEdit:Boolean(input.key), schools:[base.home,base.away],
    }}});
  });

  const home = page.locator('#home-score');
  const away = page.locator('#away-score');
  const tie = page.locator('[name=tieWinner]');
  const save = page.locator('#save-match');
  async function open(id) {
    await page.locator('[data-score="' + id + '"]').click();
    await page.locator('#match-dialog').waitFor();
  }
  async function saveResult() {
    assert(await save.isEnabled());
    await save.click();
    await page.locator('#match-dialog').waitFor({state:'hidden'});
  }

  await page.goto(root + '/admin.html');
  await page.locator('#key').fill('qa');
  await page.locator('#login-form [type=submit]').click();
  await page.locator('[data-workspace=results]').click();
  await open('FUB-01');
  await home.fill('0');
  await away.fill('0');
  assert(await tie.isVisible());
  assert.equal(await tie.getAttribute('required'),null);
  await saveResult();
  assert.equal(matches[0].tieWinner,'');

  await open('FUB-02');
  await home.fill('0');
  await away.fill('0');
  assert(await save.isDisabled());
  await tie.selectOption('away');
  await saveResult();
  assert.equal(matches[1].tieWinner,'away');

  await open('VUB-01');
  await home.fill('1');
  await away.fill('1');
  assert(await save.isDisabled());
  await away.fill('2');
  await saveResult();
  assert.deepEqual([matches[2].homeScore,matches[2].awayScore,matches[2].scoreSets],[1,2,[]]);

  await page.goto(root + '/#results?day=1');
  await page.locator('.report-score').first().waitFor();
  const scores = await page.locator('.report-score').allTextContents();
  assert(scores.includes('0–0'));
  assert(scores.includes('0–0 P'));
  assert(scores.includes('1–2เซต'));
  assert.equal(await page.locator('.report-sets').count(),0);

  await page.goto(root + '/admin.html');
  if (await page.locator('#key').isVisible()) {
    await page.locator('#key').fill('qa');
    await page.locator('#login-form [type=submit]').click();
  }
  await page.locator('[data-workspace=results]').click();
  await page.locator('[data-status-filter=completed]').click();
  await open('FUB-01');
  await tie.selectOption('home');
  assert.match(await page.locator('.preview-score').textContent(),/^P 0/);
  await saveResult();

  await open('VUB-01');
  assert.equal(await home.inputValue(),'1');
  assert.equal(await away.inputValue(),'2');
  for (const [name,value] of Object.entries({homeSet1:'25',awaySet1:'18',homeSet2:'25',awaySet2:'22'})) {
    await page.locator('[name=' + name + ']').fill(value);
  }
  await saveResult();
  assert.deepEqual([matches[2].homeScore,matches[2].awayScore,matches[2].scoreSets],[2,0,[[25,18],[25,22]]]);
  await open('VUB-01');
  await page.locator('#clear-result').click();
  await saveResult();
  assert.deepEqual([matches[2].homeScore,matches[2].awayScore,matches[2].scoreSets],['','',[]]);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
console.log('PASS: optional and required shootout winners, public scores, set-only volleyball results, adding set points and clearing results');
