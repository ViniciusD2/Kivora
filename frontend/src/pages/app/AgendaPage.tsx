import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Search } from 'lucide-react'
import { api, errMsg } from '../../lib/api'
import { WEEKDAYS_SHORT, brl, formatPhone } from '../../lib/format'
import { addDays, addMonths, dayNumber, dayOf, endOfMonth, fmtDayLong, fmtDayShort, fmtMonth, startOfMonth, startOfWeek, timeOf, todayIn, weekdayOf } from '../../lib/dates'
import type { Appointment, Professional, Service, Status } from '../../lib/types'
import { useAuth } from '../../components/AuthContext'
import { AppointmentForm } from '../../components/AppointmentForm'
import { useToast } from '../../components/Toast'
import { useQuery } from '../../hooks/useQuery'
import { Button, ConfirmDialog, Empty, ErrorBox, Modal, PageHeader, Spinner, StatusBadge, cx } from '../../components/ui'

type View = 'day' | 'week' | 'month'
const VIEWS: { id: View; label: string }[] = [{ id: 'day', label: 'Dia' }, { id: 'week', label: 'Semana' }, { id: 'month', label: 'Mês' }]

function range(view: View, day: string): [string, string] {
  if (view === 'day') return [day, day]
  if (view === 'week') { const s = startOfWeek(day); return [s, addDays(s, 6)] }
  const s = startOfMonth(day); return [s, endOfMonth(day)]
}

function Card({ a, tz, onClick, compact }: { a: Appointment; tz: string; onClick: () => void; compact?: boolean }) {
  return (
    <button onClick={onClick} className={cx('flex w-full items-center gap-3 rounded-xl border border-l-4 border-white/10 bg-ink-850/70 text-left transition hover:border-brand-500/50', ({ confirmed: 'border-l-emerald-400', pending: 'border-l-amber-400', completed: 'border-l-sky-400', cancelled: 'border-l-rose-400 opacity-60', no_show: 'border-l-slate-500 opacity-60' } as Record<string, string>)[a.status], compact ? 'p-2' : 'p-3.5')}>
      <span className={cx('shrink-0 font-semibold text-white', compact ? 'w-11 text-xs' : 'w-14 text-base')}>{timeOf(a.startsAt, tz)}</span>
      <span className="min-w-0 flex-1"><span className={cx('block truncate font-medium text-white', compact ? 'text-xs' : 'text-sm')}>{a.serviceName}</span><span className={cx('block truncate text-slate-400', compact ? 'text-[11px]' : 'text-xs')}>{a.customerName}{!compact && ` • ${a.professionalName}`}</span></span>
      {!compact && <span className="hidden text-sm text-slate-300 sm:block">{brl(a.priceCents)}</span>}
      {!compact && <StatusBadge status={a.status} />}
      {compact && <span className={cx('h-2 w-2 shrink-0 rounded-full', a.status === 'confirmed' ? 'bg-emerald-400' : a.status === 'pending' ? 'bg-amber-400' : a.status === 'completed' ? 'bg-sky-400' : 'bg-slate-500')} />}
    </button>
  )
}

function Detail({ a, tz, onClose, onChanged, onEdit }: { a: Appointment; tz: string; onClose: () => void; onChanged: () => void; onEdit: () => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState<Status | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)

  async function setStatus(s: Status) {
    setBusy(s)
    try { await api.patch(`/api/admin/appointments/${a.id}/status`, { status: s }); toast.ok('Status atualizado.'); onChanged() }
    catch (x) { toast.err(errMsg(x)) } finally { setBusy(null); setConfirmCancel(false) }
  }
  const active = a.status === 'pending' || a.status === 'confirmed'
  const row = (k: string, v: string) => <div className="flex justify-between gap-4 py-2 text-sm"><dt className="text-slate-400">{k}</dt><dd className="text-right text-white">{v}</dd></div>
  return (
    <>
      <Modal open onClose={onClose} title="Detalhes do agendamento"
        footer={<div className="flex w-full flex-wrap justify-end gap-2">
          {a.status === 'pending' && <Button loading={busy === 'confirmed'} onClick={() => void setStatus('confirmed')}>Confirmar</Button>}
          {a.status === 'confirmed' && <Button loading={busy === 'completed'} onClick={() => void setStatus('completed')}>Concluir</Button>}
          {a.status === 'confirmed' && <Button variant="secondary" loading={busy === 'no_show'} onClick={() => void setStatus('no_show')}>Não compareceu</Button>}
          {active && <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={onEdit}>Editar</Button>}
          {active && <Button variant="danger" onClick={() => setConfirmCancel(true)}>Cancelar</Button>}
          {(a.status === 'cancelled' || a.status === 'no_show') && <Button variant="secondary" loading={busy === 'confirmed'} onClick={() => void setStatus('confirmed')}>Reativar</Button>}
        </div>}>
        <div className="mb-2 flex items-center justify-between"><p className="text-lg font-semibold text-white">{a.serviceName}</p><StatusBadge status={a.status} /></div>
        <dl className="divide-y divide-white/10">
          {row('Cliente', a.customerName)}{row('Telefone', formatPhone(a.customerPhone))}{row('Profissional', a.professionalName)}
          {row('Data', fmtDayLong(dayOf(a.startsAt, tz)))}{row('Horário', `${timeOf(a.startsAt, tz)} – ${timeOf(a.endsAt, tz)}`)}{row('Valor', brl(a.priceCents))}
          {row('Origem', a.source === 'public' ? 'Página pública' : 'Cadastro interno')}
        </dl>
        {a.notes && <p className="mt-3 rounded-xl bg-ink-850/60 p-3 text-sm text-slate-300">{a.notes}</p>}
      </Modal>
      <ConfirmDialog open={confirmCancel} title="Cancelar agendamento" confirmLabel="Cancelar agendamento" loading={busy === 'cancelled'} message={`Cancelar o horário de ${a.customerName}? O horário voltará a ficar disponível.`} onConfirm={() => void setStatus('cancelled')} onClose={() => setConfirmCancel(false)} />
    </>
  )
}

export default function AgendaPage() {
  const { est } = useAuth()
  const tz = est!.timezone
  const today = todayIn(tz)
  const [view, setView] = useState<View>('day')
  const [day, setDay] = useState(today)
  const [pro, setPro] = useState('')
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  const [selected, setSelected] = useState<Appointment | null>(null)
  const [form, setForm] = useState<{ initial: Appointment | null } | null>(null)
  const [from, to] = range(view, day)

  const appts = useQuery(() => api.get<Appointment[]>(`/api/admin/appointments?from=${from}&to=${to}${pro ? `&professionalId=${pro}` : ''}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`), [from, to, pro, dq])
  const pros = useQuery(() => api.get<Professional[]>('/api/admin/professionals'), [])
  const svcs = useQuery(() => api.get<Service[]>('/api/admin/services'), [])

  const byDay = useMemo(() => {
    const m = new Map<string, Appointment[]>()
    for (const a of appts.data ?? []) { const d = dayOf(a.startsAt, tz); (m.get(d) ?? m.set(d, []).get(d)!).push(a) }
    return m
  }, [appts.data, tz])

  const step = (dir: 1 | -1) => setDay(view === 'day' ? addDays(day, dir) : view === 'week' ? addDays(day, 7 * dir) : addMonths(day, dir))
  const label = view === 'day' ? fmtDayLong(day) : view === 'week' ? `${fmtDayShort(from)} – ${fmtDayShort(to)}` : fmtMonth(day)
  const afterChange = () => { setSelected(null); setForm(null); void appts.reload() }
  const canCreate = (svcs.data?.some((s) => s.active) ?? false) && (pros.data?.some((p) => p.active) ?? false)

  const weekStrip = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(day), i))
  const monthCells = (() => {
    const start = startOfWeek(startOfMonth(day)); const out: string[] = []
    for (let d = start; out.length < 42; d = addDays(d, 1)) { out.push(d); if (out.length >= 35 && d >= endOfMonth(day) && weekdayOf(d) === 0) break }
    return out
  })()

  return (
    <div className="animate-fade-up">
      <PageHeader title="Agenda" action={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setForm({ initial: null })} disabled={!canCreate} title={canCreate ? undefined : 'Cadastre ao menos um serviço e um profissional ativos'}>Novo agendamento</Button>} />
      {!canCreate && pros.data && svcs.data && <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">Para criar agendamentos, cadastre ao menos um serviço e um profissional ativo.</p>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" className="flex rounded-xl border border-white/10 bg-ink-850/60 p-1">{VIEWS.map((v) => <button key={v.id} role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)} className={cx('rounded-lg px-3.5 py-1.5 text-sm font-medium transition', view === v.id ? 'bg-brand-500/25 text-white' : 'text-slate-400 hover:text-white')}>{v.label}</button>)}</div>
        <div className="flex items-center gap-1"><button onClick={() => step(-1)} aria-label="Anterior" className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><ChevronLeft className="h-4 w-4" /></button>
          <button onClick={() => setDay(today)} className="rounded-lg px-3 py-1.5 text-xs font-medium text-brand-300 hover:bg-white/10">Hoje</button>
          <button onClick={() => step(1)} aria-label="Próximo" className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><ChevronRight className="h-4 w-4" /></button></div>
        <h2 className="text-sm font-semibold capitalize text-white sm:text-base">{label}</h2>
        <div className="ml-auto flex w-full flex-wrap gap-2 sm:w-auto">
          <select aria-label="Filtrar por profissional" className="input !w-auto" value={pro} onChange={(e) => setPro(e.target.value)}><option value="">Todos os profissionais</option>{pros.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <form onSubmit={(e) => { e.preventDefault(); setDq(q.trim()) }} className="relative flex-1 sm:flex-none"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9 sm:w-52" placeholder="Buscar cliente" aria-label="Buscar cliente" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setDq('') }} /></form>
        </div>
      </div>

      {view !== 'month' && (
        <div className="mb-4 grid grid-cols-7 gap-1.5 sm:gap-2" role="group" aria-label="Dias da semana">
          {weekStrip.map((d) => { const n = byDay.get(d)?.length ?? 0; const sel = d === day; return (
            <button key={d} onClick={() => { setDay(d); }} aria-pressed={sel} className={cx('rounded-xl border py-2 text-center transition', sel ? 'border-brand-500 bg-brand-500/25 text-white shadow-glow' : 'border-white/10 bg-ink-850/60 text-slate-400 hover:border-white/25', d === today && !sel && 'border-brand-500/50')}>
              <span className="block text-[11px]">{WEEKDAYS_SHORT[weekdayOf(d)]}</span><span className="block text-base font-semibold">{dayNumber(d)}</span>
              <span className={cx('mx-auto mt-0.5 block h-1 w-1 rounded-full', n && view === 'week' ? 'bg-brand-400' : 'bg-transparent')} /></button>) })}
        </div>
      )}

      {appts.loading && !appts.data ? <Spinner /> : appts.error && !appts.data ? <ErrorBox message={appts.error} onRetry={appts.reload} /> : (
        <>
          {view === 'day' && ((byDay.get(day)?.length ?? 0) === 0
            ? <Empty title="Nenhum agendamento neste dia" text={dq ? 'Nenhum resultado para a busca.' : 'Os horários marcados aparecem aqui.'} icon={<CalendarDays className="h-6 w-6" />} action={canCreate ? <Button onClick={() => setForm({ initial: null })}>Novo agendamento</Button> : undefined} />
            : <ul className="space-y-2.5">{byDay.get(day)!.map((a) => <li key={a.id}><Card a={a} tz={tz} onClick={() => setSelected(a)} /></li>)}</ul>)}

          {view === 'week' && (
            <div className="grid gap-3 md:grid-cols-7">
              {weekStrip.map((d) => (
                <section key={d} className={cx('rounded-xl border p-2.5', d === today ? 'border-brand-500/40 bg-brand-500/5' : 'border-white/10 bg-ink-850/40')}>
                  <h3 className="mb-2 flex items-baseline justify-between text-xs font-semibold text-slate-300"><span>{WEEKDAYS_SHORT[weekdayOf(d)]} {dayNumber(d)}</span><span className="font-normal text-slate-400">{byDay.get(d)?.length ?? 0}</span></h3>
                  <ul className="space-y-1.5">{(byDay.get(d) ?? []).map((a) => <li key={a.id}><Card a={a} tz={tz} compact onClick={() => setSelected(a)} /></li>)}{!byDay.get(d) && <li className="py-2 text-center text-[11px] text-slate-600">—</li>}</ul>
                </section>))}
            </div>
          )}

          {view === 'month' && (
            <div className="card overflow-hidden">
              <div className="grid grid-cols-7 border-b border-white/10 text-center text-[11px] text-slate-400">{[1, 2, 3, 4, 5, 6, 0].map((w) => <div key={w} className="py-2">{WEEKDAYS_SHORT[w]}</div>)}</div>
              <div className="grid grid-cols-7">
                {monthCells.map((d) => { const n = byDay.get(d)?.length ?? 0; const inMonth = d.slice(0, 7) === day.slice(0, 7); return (
                  <button key={d} onClick={() => { setDay(d); setView('day') }} className={cx('flex min-h-[3.75rem] flex-col items-center gap-1 border-b border-r border-white/5 p-1.5 text-sm transition hover:bg-white/5 sm:min-h-[5rem]', !inMonth && 'opacity-35', d === today && 'bg-brand-500/10')}>
                    <span className={cx('grid h-6 w-6 place-items-center rounded-full text-xs', d === today ? 'bg-brand-600 font-semibold text-white' : 'text-slate-300')}>{dayNumber(d)}</span>
                    {n > 0 && <span className="rounded-full bg-brand-500/25 px-2 text-[11px] font-medium text-brand-200">{n}</span>}</button>) })}
              </div>
            </div>
          )}
        </>
      )}

      {selected && !form && <Detail a={selected} tz={tz} onClose={() => setSelected(null)} onChanged={afterChange} onEdit={() => setForm({ initial: selected })} />}
      {form && <AppointmentForm initial={form.initial} defaultDay={view === 'day' ? day : today} services={svcs.data ?? []} professionals={pros.data ?? []} onClose={() => setForm(null)} onSaved={afterChange} />}
    </div>
  )
}
