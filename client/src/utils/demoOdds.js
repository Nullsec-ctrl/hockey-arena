// Детерминированные демо-коэффициенты: для одного матча всегда одинаковые
export function demoOdds(matchId, side) {
  let h = 0;
  for (const ch of String(matchId)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const shift = side === 'home' ? 0 : side === 'draw' ? 3 : 7;
  return (1.45 + ((h + shift) % 90) / 55).toFixed(2);
}
