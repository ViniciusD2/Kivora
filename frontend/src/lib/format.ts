export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** "40,00" | "40.5" | "R$ 1.250,90" -> centavos. NaN se inválido. */
export function parseMoney(input: string): number {
  const s = input.replace(/[^\d,.-]/g, '')
  if (!s) return NaN
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  const n = Number(normalized)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN
}
export const centsToInput = (c: number) => (c / 100).toFixed(2).replace('.', ',')

export function duration(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

export function formatPhone(raw?: string) {
  const d = (raw ?? '').replace(/\D/g, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return raw ?? ''
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')

export const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendente', confirmed: 'Confirmado', completed: 'Concluído', cancelled: 'Cancelado', no_show: 'Não compareceu',
}
export const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const CATEGORIES = ['Salão de Beleza', 'Barbearia', 'Clínica', 'Estúdio de Estética', 'Estúdio de Unhas', 'Outro']

export function slugify(s: string) {
  return s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-+|-+$)/g, '').slice(0, 60).replace(/-+$/, '')
}

/** Máscara (91) 99999-0000: só dígitos, máx. 11. */
export function maskPhone(raw: string) {
  const d = raw.replace(/\D/g, '').slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}
export const phoneDigits = (s: string) => s.replace(/\D/g, '')
export const isValidPhone = (s: string) => { const d = phoneDigits(s); return (d.length === 10 || d.length === 11) && Number(d.slice(0, 2)) >= 11 }

/** "joão da SILVA" -> "João da Silva" */
export function titleCase(s: string) {
  const small = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])
  return s.trim().replace(/\s+/g, ' ').toLowerCase().split(' ')
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')
}
/** Só dígitos (para campos como duração). */
export const onlyDigits = (s: string, max = 6) => s.replace(/\D/g, '').slice(0, max)
