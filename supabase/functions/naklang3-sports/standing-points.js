export function standingWinner(match) {
  const home = Number(match.homeScore);
  const away = Number(match.awayScore);
  if (home > away) return 'home';
  if (away > home) return 'away';
  const shootoutWinner = match.tieWinner || match.winnerSide;
  return match.sport === 'football' && ['home', 'away'].includes(shootoutWinner) ? shootoutWinner : '';
}

export function standingPoints(sport, winner, side) {
  if (winner === side) return sport === 'football' ? 3 : 1;
  return sport === 'football' && !winner ? 1 : 0;
}
