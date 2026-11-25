/**
 * Datas de agendamento são sempre interpretadas no FUSO DO ESTABELECIMENTO, nunca no do navegador.
 * "Dia" = string YYYY-MM-DD; aritmética feita em UTC ao meio-dia para evitar saltos de fuso.
 */
const toDate = (day: string) => new Date(`${day}T12:00:00Z`)
const toDay = (d: Date) => d.toISOString().slice(0, 10)

export const addDays = (day: string, n: number) => { const d = toDate(day); d.setUTCDate(d.getUTCDate() + n); return toDay(d) }
export const weekdayOf = (day: string) => toDate(day).getUTCDay() // 0 = domingo
export const startOfWeek = (day: string) => addDays(day, -((weekdayOf(day) + 6) % 7)) // segunda
export const startOfMonth = (day: string) => `${day.slice(0, 7)}-01`
export const endOfMonth = (day: string) => { const d = toDate(startOfMonth(day)); d.setUTCMonth(d.getUTCMonth() + 1, 0); return toDay(d) }
export const addMonths = (day: string, n: number) => { const d = toDate(startOfMonth(day)); d.setUTCMonth(d.getUTCMonth() + n, 1); return toDay(d) }

export function todayIn(tz: string, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}
export const dayOf = (iso: string, tz: string) => todayIn(tz, new Date(iso))
export const timeOf = (iso: string, tz: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso))

export const fmtDayLong = (day: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(toDate(day))
export const fmtDayShort = (day: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' }).format(toDate(day))
export const fmtMonth = (day: string) => {
  const s = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(toDate(day))
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const dayNumber = (day: string) => Number(day.slice(8, 10))
export const fmtDateTime = (iso: string, tz: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso))

/** Converte "YYYY-MM-DD" + "HH:mm" no fuso tz para um instante ISO com offset correto. */
export function zonedToIso(day: string, hhmm: string, tz: string) {
  const guess = new Date(`${day}T${hhmm}:00Z`)
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(guess)
  const name = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name)
  const offsetMin = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0
  return new Date(guess.getTime() - offsetMin * 60000).toISOString()
}
