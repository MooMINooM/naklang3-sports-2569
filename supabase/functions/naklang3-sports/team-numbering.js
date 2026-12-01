const numbers = Array.from({length: 10}, (_, index) => String(index + 1));

export function jointTeamFor(teams, key, configured={}) {
  if (Object.hasOwn(configured, key)) return configured[key];
  const [sport, level] = key.split(':');
  if (level === 'middle' || !['football', 'volleyball'].includes(sport)) return null;
  const first = numbers.find(number => (teams[number] || '').includes('หนองด้วง'));
  const second = numbers.find(number => (teams[number] || '').includes('ซำขอนแก่น'));
  return first && second && first !== second ? {members:[first, second], coordinator:first} : null;
}

export function sportTeamNumbers(teams, key, configured={}, pool=numbers) {
  const joint = jointTeamFor(teams, key, configured);
  const entries = pool.map(number => ({number, sourceNumbers:[number], school:teams[number] || ''}));
  if (!joint) return entries;
  const anchor = pool.find(number => joint.members.includes(number));
  return entries.filter(entry => !joint.members.includes(entry.number) || entry.number === anchor).map((entry, index) => ({
    number: String(index + 1),
    sourceNumbers: entry.number === anchor ? joint.members : entry.sourceNumbers,
    school: entry.number === anchor ? joint.name || joint.members.map(number => teams[number]).join(' + ') : entry.school,
  }));
}
