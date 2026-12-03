import {escapeHtml as esc} from './sports-data.js?v=20261203-primary-petanque';
import {schoolLogoAssets} from './school-logo-assets.js?v=20261130-logos';

const schoolKey = name => String(name ?? '').normalize('NFC').trim().replace(/^โรงเรียน\s*/, '').replace(/\s+/g, '');

export function resolveSchoolLogo(name, logos = {}) {
  const key = schoolKey(name);
  const entry = Object.entries(logos).find(([school]) => school === name) ||
    Object.entries(logos).find(([school]) => schoolKey(school) === key);
  const raw = String(entry?.[1] || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    const saved = Object.entries(schoolLogoAssets).find(([school]) => schoolKey(school) === key)?.[1];
    return saved?.source === raw ? saved.asset : url.href;
  } catch { return ''; }
}

export function schoolLogoMarkup(name, logos = {}) {
  const url = resolveSchoolLogo(name, logos);
  return '<span class="school-emblem">' + (url ? '<img class="school-mark" src="' + esc(url) +
    '" alt="" width="28" height="28" loading="lazy" referrerpolicy="no-referrer">' : '') +
    '<span class="school-logo-fallback" title="ยังไม่มีโลโก้ที่แสดงได้"' + (url ? ' hidden' : '') + '>🏫</span></span>';
}

export function handleSchoolLogoError(event) {
  const image = event.target;
  if (!image.matches?.('.school-mark')) return;
  image.hidden = true;
  const fallback = image.nextElementSibling;
  if (fallback?.classList.contains('school-logo-fallback')) fallback.hidden = false;
}

export const splitSchoolNames = name => String(name ?? '').split(/\s*\+\s*|\s*และ(?=โรงเรียน)\s*/).map(school=>school.trim()).filter(Boolean);

export function schoolNameMarkup(name, logos = {}) {
  const schools = splitSchoolNames(name);
  const marks = schools.map(school => schoolLogoMarkup(school, logos)).join('');
  return '<span class="school-name' + (schools.length > 1 ? ' school-name-combined' : '') + '">' +
    (marks ? '<span class="school-marks" aria-hidden="true">' + marks + '</span>' : '') +
    '<span class="school-name-text">' + esc(name) + '</span></span>';
}
