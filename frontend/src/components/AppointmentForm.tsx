import { FormEvent, useEffect, useMemo, useState } from 'react'
import { ApiError, api, errMsg } from '../lib/api'
import { dayOf, timeOf, todayIn, zonedToIso } from '../lib/dates'
import { duration, brl, isValidPhone, titleCase } from '../lib/format'
import type { Appointment, Customer, Professional, Service, Slot } from '../lib/types'
import { useAuth } from './AuthContext'
import { useToast } from './Toast'
import { useQuery } from '../hooks/useQuery'
import { Button, Field, Modal, PhoneInput, cx } from './ui'

/** Criar (initial = null) ou remarcar/editar um agendamento pela agenda interna. */
export function AppointmentForm({ initial, defaultDay, services, professionals, onClose, onSaved }: {
  initial: Appointment | null; defaultDay: string; services: Service[]; professionals: Professional[]; onClose: () => void; onSaved: () => void
}) {
  const { est } = useAuth()
  const toast = useToast()
  const tz = est!.timezone
  const customers = useQuery(() => api.get<Customer[]>('/api/admin/customers'), [], !initial)
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [customerId, setCustomerId] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [serviceId, setServiceId] = useState(initial?.serviceId ?? '')
  const [professionalId, setProfessionalId] = useState(initial?.professionalId ?? '')
  const [day, setDay] = useState(initial ? dayOf(initial.startsAt, tz) : defaultDay)
  const [startsAt, setStartsAt] = useState<string | null>(initial?.startsAt ?? null)
  const [manual, setManual] = useState('')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [busy, setBusy] = useState(false)

  const activeServices = services.filter((s) => s.active || s.id === initial?.serviceId)
  const eligible = useMemo(
    () => professionals.filter((p) => (p.active || p.id === initial?.professionalId) && p.serviceIds.includes(serviceId)),
    [professionals, serviceId, initial])
  useEffect(() => { if (professionalId && !eligible.some((p) => p.id === professionalId)) { setProfessionalId(''); setStartsAt(null) } }, [eligible, professionalId])

  const ready = Boolean(serviceId && professionalId && day)
  const slots = useQuery(
    () => api.get<Slot[]>(`/api/admin/appointments/availability?serviceId=${serviceId}&professionalId=${professionalId}&date=${day}`),
    [serviceId, professionalId, day], ready)
  const currentInList = initial && dayOf(initial.startsAt, tz) === day && serviceId === initial.serviceId && professionalId === initial.professionalId
  const options: Slot[] = useMemo(() => {
    const list = [...(slots.data ?? [])]
    if (currentInList && initial && !list.some((s) => s.startsAt === initial.startsAt)) list.push({ startsAt: initial.startsAt, time: timeOf(initial.startsAt, tz), professionalIds: [] })
    return list.sort((a, b) => a.time.localeCompare(b.time))
  }, [slots.data, currentInList, initial, tz])
  const svc = services.find((s) => s.id === serviceId)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const when = manual ? zonedToIso(day, manual, tz) : startsAt
    if (!serviceId || !professionalId) return toast.err('Escolha o serviço e o profissional.')
    if (!when) return toast.err('Escolha um horário.')
    if (!initial) {
      if (mode === 'existing' && !customerId) return toast.err('Escolha o cliente.')
      if (mode === 'new' && (name.trim().length < 2 || !isValidPhone(phone))) return toast.err('Informe nome e telefone (com DDD) do cliente.')
    }
    setBusy(true)
    try {
      if (initial) await api.put(`/api/admin/appointments/${initial.id}`, { serviceId, professionalId, startsAt: when, notes: notes.trim() || undefined })
      else await api.post('/api/admin/appointments', mode === 'existing'
        ? { customerId, serviceId, professionalId, startsAt: when, notes: notes.trim() || undefined }
        : { customerName: titleCase(name), customerPhone: phone, customerEmail: email.trim() || undefined, serviceId, professionalId, startsAt: when, notes: notes.trim() || undefined })
      toast.ok(initial ? 'Agendamento atualizado.' : 'Agendamento criado.'); onSaved()
    } catch (x) {
      toast.err(errMsg(x))
      if (x instanceof ApiError && (x.code === 'SLOT_TAKEN' || x.code === 'SLOT_UNAVAILABLE')) { setStartsAt(null); setManual(''); void slots.reload() }
    } finally { setBusy(false) }
  }

  return (
    <Modal open wide onClose={onClose} title={initial ? 'Editar agendamento' : 'Novo agendamento'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" form="appt-form" loading={busy}>Salvar</Button></>}>
      <form id="appt-form" onSubmit={submit} className="space-y-4" noValidate>
        {initial ? (
          <p className="rounded-xl bg-ink-850/60 p-3 text-sm text-slate-300">Cliente: <b className="text-white">{initial.customerName}</b></p>
        ) : (
          <fieldset className="space-y-3">
            <div className="flex gap-2">{(['existing', 'new'] as const).map((m) => (
              <button type="button" key={m} onClick={() => setMode(m)} className={cx('flex-1 rounded-xl border px-3 py-2 text-sm transition', mode === m ? 'border-brand-500 bg-brand-500/15 text-white' : 'border-white/10 text-slate-400')}>{m === 'existing' ? 'Cliente cadastrado' : 'Novo cliente'}</button>))}</div>
            {mode === 'existing' ? (
              <Field label="Cliente">{(id) => <select id={id} className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}><option value="">Selecione…</option>{customers.data?.map((c) => <option key={c.id} value={c.id}>{c.fullName} — {c.phone}</option>)}</select>}</Field>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3"><Field label="Nome">{(id) => <input id={id} className="input" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
                <Field label="Telefone">{(id) => <PhoneInput id={id} value={phone} onChange={setPhone} />}</Field>
                <Field label="E-mail (opcional)">{(id) => <input id={id} type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field></div>
            )}
          </fieldset>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Serviço">{(id) => <select id={id} className="input" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setStartsAt(null); setManual('') }}><option value="">Selecione…</option>{activeServices.map((s) => <option key={s.id} value={s.id}>{s.name} — {brl(s.priceCents)} • {duration(s.durationMinutes)}</option>)}</select>}</Field>
          <Field label="Profissional" hint={serviceId && eligible.length === 0 ? 'Nenhum profissional ativo realiza este serviço.' : undefined}>{(id) => <select id={id} className="input" value={professionalId} disabled={!serviceId} onChange={(e) => { setProfessionalId(e.target.value); setStartsAt(null); setManual('') }}><option value="">Selecione…</option>{eligible.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field>
        </div>
        <Field label="Data">{(id) => <input id={id} type="date" className="input" min={initial ? undefined : todayIn(tz)} value={day} onChange={(e) => { setDay(e.target.value); setStartsAt(null); setManual('') }} />}</Field>
        <div>
          <p className="mb-2 text-xs font-medium text-slate-300">Horário {svc && <span className="font-normal text-slate-400">({duration(svc.durationMinutes)})</span>}</p>
          {!ready ? <p className="text-sm text-slate-400">Escolha serviço, profissional e data para ver os horários livres.</p>
            : slots.loading && !slots.data ? <p className="text-sm text-slate-400">Buscando horários…</p>
            : slots.error ? <p className="text-sm text-rose-400">{slots.error}</p>
            : options.length === 0 ? <p className="text-sm text-slate-400">Sem horários livres neste dia (fechado, bloqueado ou lotado). Você ainda pode informar um horário específico abaixo.</p>
            : <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{options.map((s) => (
              <button type="button" key={s.startsAt} aria-pressed={!manual && startsAt === s.startsAt} onClick={() => { setStartsAt(s.startsAt); setManual('') }}
                className={cx('rounded-lg border py-2 text-sm transition', !manual && startsAt === s.startsAt ? 'border-brand-500 bg-brand-500/25 text-white' : 'border-white/10 text-slate-300 hover:border-white/30')}>{s.time}</button>))}</div>}
          {ready && <div className="mt-3 flex items-center gap-2 text-xs text-slate-400"><span>Ou horário específico:</span><input type="time" aria-label="Horário específico" className="input !w-auto !py-1.5" value={manual} onChange={(e) => { setManual(e.target.value); setStartsAt(null) }} /></div>}
        </div>
        <Field label="Observações">{(id) => <textarea id={id} rows={2} className="input resize-none" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
      </form>
    </Modal>
  )
}
