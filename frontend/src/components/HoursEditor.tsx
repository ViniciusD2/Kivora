import { Coffee } from 'lucide-react'
import type { Hours } from '../lib/types'
import { WEEKDAYS } from '../lib/format'
import { Switch } from './ui'

export const hhmm = (t?: string | null) => (t ? t.slice(0, 5) : '')
export const ORDER = [1, 2, 3, 4, 5, 6, 0] // exibe segunda → domingo
export const defaultHours = (): Hours[] =>
  [0, 1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, open: d !== 0, openTime: d !== 0 ? '08:00' : null, closeTime: d === 6 ? '14:00' : d !== 0 ? '18:00' : null }))

/** Garante 7 dias (completa os que faltam) para edição. */
export function fillWeek(list: Hours[], fallback: Hours[] = defaultHours()): Hours[] {
  return [0, 1, 2, 3, 4, 5, 6].map((d) => list.find((h) => h.weekday === d) ?? { ...fallback.find((f) => f.weekday === d)! })
}

/** Valida e converte para o formato da API; devolve mensagem de erro ou null. */
export function validateWeek(week: Hours[]): string | null {
  for (const h of week) {
    if (!h.open) continue
    const o = hhmm(h.openTime), c = hhmm(h.closeTime), bs = hhmm(h.breakStart), be = hhmm(h.breakEnd)
    if (!o || !c || o >= c) return `${WEEKDAYS[h.weekday]}: a abertura deve ser anterior ao fechamento.`
    if ((bs || be) && (!bs || !be || bs >= be)) return `${WEEKDAYS[h.weekday]}: intervalo inválido.`
    if (bs && (bs < o || be > c)) return `${WEEKDAYS[h.weekday]}: o intervalo deve estar dentro do expediente.`
  }
  return null
}
export const toPayload = (week: Hours[]): Hours[] => week.map((h) => ({
  weekday: h.weekday, open: h.open,
  openTime: h.open ? hhmm(h.openTime) : null, closeTime: h.open ? hhmm(h.closeTime) : null,
  breakStart: h.open && h.breakStart ? hhmm(h.breakStart) : null, breakEnd: h.open && h.breakEnd ? hhmm(h.breakEnd) : null,
}))

export function HoursEditor({ value, onChange, offLabel = 'Fechado' }: { value: Hours[]; onChange: (v: Hours[]) => void; offLabel?: string }) {
  const patch = (day: number, p: Partial<Hours>) => onChange(value.map((h) => (h.weekday === day ? { ...h, ...p } : h)))
  return (
    <ul className="space-y-2.5">
      {ORDER.map((d) => {
        const h = value.find((x) => x.weekday === d)!
        const hasBreak = Boolean(h.breakStart || h.breakEnd)
        return (
          <li key={d} className="rounded-xl border border-white/10 bg-ink-850/60 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-28 text-sm font-medium text-white">{WEEKDAYS[d]}</span>
              {h.open ? (
                <div className="flex flex-1 items-center gap-2">
                  <input type="time" aria-label={`${WEEKDAYS[d]} abertura`} className="input !w-auto !py-1.5" value={hhmm(h.openTime)} onChange={(e) => patch(d, { openTime: e.target.value })} />
                  <span className="text-slate-400">–</span>
                  <input type="time" aria-label={`${WEEKDAYS[d]} fechamento`} className="input !w-auto !py-1.5" value={hhmm(h.closeTime)} onChange={(e) => patch(d, { closeTime: e.target.value })} />
                  <button type="button" title="Intervalo (pausa)" aria-label="Alternar intervalo" onClick={() => patch(d, hasBreak ? { breakStart: null, breakEnd: null } : { breakStart: '12:00', breakEnd: '13:00' })}
                    className={`ml-1 rounded-lg p-2 ${hasBreak ? 'bg-brand-500/20 text-brand-300' : 'text-slate-400 hover:bg-white/5'}`}><Coffee className="h-4 w-4" /></button>
                </div>
              ) : <span className="flex-1 text-sm text-slate-400">{offLabel}</span>}
              <Switch checked={h.open} onChange={(v) => patch(d, v ? { open: true, openTime: h.openTime ?? '08:00', closeTime: h.closeTime ?? '18:00' } : { open: false })} label={`${WEEKDAYS[d]} ativo`} />
            </div>
            {h.open && hasBreak && (
              <div className="mt-2.5 flex items-center gap-2 pl-0 text-xs text-slate-400 sm:pl-[7.75rem]">
                <Coffee className="h-3.5 w-3.5" />Intervalo
                <input type="time" aria-label="Início do intervalo" className="input !w-auto !py-1" value={hhmm(h.breakStart)} onChange={(e) => patch(d, { breakStart: e.target.value })} />
                <span>–</span>
                <input type="time" aria-label="Fim do intervalo" className="input !w-auto !py-1" value={hhmm(h.breakEnd)} onChange={(e) => patch(d, { breakEnd: e.target.value })} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
