/** Conveniência: guarda neste aparelho os links ("tokens") dos agendamentos feitos. Os dados reais ficam no banco. */
const KEY = 'kivora:bookings'
export function getTokens(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] }
}
export function addToken(t: string) {
  try { localStorage.setItem(KEY, JSON.stringify([t, ...getTokens().filter((x) => x !== t)].slice(0, 30))) } catch { /* storage indisponível */ }
}
