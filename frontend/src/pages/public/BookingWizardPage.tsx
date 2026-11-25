import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Users } from 'lucide-react'
import { ApiError, errMsg, publicApi } from '../../lib/api'
import { brl, duration, isValidPhone, titleCase } from '../../lib/format'
import { WEEKDAYS_SHORT } from '../../lib/format'
import { addDays, addMonths, dayNumber, endOfMonth, fmtDayLong, fmtMonth, startOfMonth, startOfWeek, timeOf, todayIn, weekdayOf, dayOf } from '../../lib/dates'
import { addToken } from '../../lib/myBookings'
import type { PublicBooking, PublicEstablishment, Slot } from '../../lib/types'
import { PublicShell } from '../../components/PublicShell'
import { useToast } from '../../components/Toast'
import { useQuery } from '../../hooks/useQuery'
import { Avatar, Button, ErrorBox, Field, PhoneInput, Spinner, cx } from '../../components/ui'

const STEPS = ['Serviço', 'Profissional', 'Data', 'Horário', 'Dados', 'Revisão']
const MAX_DAYS = 90
const ANY = 'any'

export default function BookingWizardPage() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const est = useQuery(() => publicApi.get<PublicEstablishment>(`/api/public/establishments/${encodeURIComponent(slug)}`), [slug])
  const e = est.data

  const pre = params.get('servico')
  const [step, setStep] = useState(0)
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [proId, setProId] = useState<string | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [month, setMonth] = useState<string>('')
  const [slot, setSlot] = useState<Slot | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => { // serviço pré-selecionado pela página do negócio
    if (e && pre && serviceId === null && e.services.some((s) => s.id === pre)) { setServiceId(pre); setStep(1) }
  }, [e, pre, serviceId])
  useEffect(() => { if (e && !month) setMonth(startOfMonth(todayIn(e.timezone))) }, [e, month])

  const service = e?.services.find((s) => s.id === serviceId)
  const pros = useMemo(() => (e && serviceId ? e.professionals.filter((p) => p.serviceIds.includes(serviceId)) : []), [e, serviceId])
  const pro = proId && proId !== ANY ? pros.find((p) => p.id === proId) : undefined
  const tz = e?.timezone ?? 'America/Belem'
  const today = todayIn(tz)

  const slots = useQuery(
    () => publicApi.get<Slot[]>(`/api/public/establishments/${encodeURIComponent(slug)}/availability?serviceId=${serviceId}&date=${day}${proId && proId !== ANY ? `&professionalId=${proId}` : ''}`),
    [slug, serviceId, proId, day], step === 3 && Boolean(serviceId && proId && day))

  if (est.loading && !e) return <PublicShell><Spinner /></PublicShell>
  if (est.error || !e) return <PublicShell><ErrorBox message={est.error ?? 'Estabelecimento não encontrado.'} onRetry={est.reload} /></PublicShell>

  const back = () => setStep((s) => Math.max(0, s - 1))
  const canNext = [Boolean(serviceId), Boolean(proId), Boolean(day), Boolean(slot), true, true][step]

  function next() {
    if (step === 4) {
      const er: Record<string, string> = {}
      if (name.trim().length < 2) er.name = 'Informe seu nome.'
      const d = phone.replace(/\D/g, '')
      if (!isValidPhone(phone)) er.phone = 'Informe um telefone válido com DDD.'
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) er.email = 'E-mail inválido.'
      setErrs(er); if (Object.keys(er).length) return
    }
    setStep((s) => s + 1)
  }

  async function confirm(ev: FormEvent) {
    ev.preventDefault()
    if (!slot || !serviceId) return
    setBusy(true)
    try {
      const b = await publicApi.post<PublicBooking>(`/api/public/establishments/${encodeURIComponent(slug)}/appointments`, {
        serviceId, professionalId: proId && proId !== ANY ? proId : undefined, startsAt: slot.startsAt,
        customerName: titleCase(name), customerPhone: phone, customerEmail: email.trim() || undefined,
      })
      addToken(b.token); nav(`/agendamento/${b.token}`, { replace: true })
    } catch (x) {
      toast.err(errMsg(x))
      if (x instanceof ApiError && (x.code === 'SLOT_TAKEN' || x.code === 'SLOT_UNAVAILABLE')) { setSlot(null); setStep(3); void slots.reload() }
    } finally { setBusy(false) }
  }

  // ---- calendário (etapa 3) ----
  const first = startOfMonth(month || today)
  const cells: string[] = []
  for (let d = startOfWeek(first); cells.length < 42; d = addDays(d, 1)) { cells.push(d); if (cells.length >= 35 && d >= endOfMonth(first) && weekdayOf(d) === 0) break }
  const maxDay = addDays(today, MAX_DAYS)

  return (
    <PublicShell>
      <div className="card animate-fade-up p-5 sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          {step > 0 ? <button onClick={back} aria-label="Voltar" className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"><ArrowLeft className="h-5 w-5" /></button>
            : <Link to={`/agendar/${slug}`} aria-label="Voltar para a página do negócio" className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"><ArrowLeft className="h-5 w-5" /></Link>}
          <ol className="flex flex-1 items-center" aria-label="Etapas">
            {STEPS.map((s, i) => (
              <li key={s} className={cx('flex items-center', i < STEPS.length - 1 && 'flex-1')} aria-current={i === step ? 'step' : undefined}>
                <span className="flex flex-col items-center gap-1"><span className={cx('grid h-7 w-7 place-items-center rounded-full text-xs font-semibold transition', i < step ? 'bg-brand-600 text-white' : i === step ? 'bg-brand-500 text-white shadow-glow' : 'bg-white/10 text-slate-400')}>{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                  <span className={cx('hidden text-[10px] sm:block', i === step ? 'text-white' : 'text-slate-400')}>{s}</span></span>
                {i < STEPS.length - 1 && <span className={cx('mx-1 mb-4 h-px flex-1 sm:mb-5', i < step ? 'bg-brand-600' : 'bg-white/10')} />}
              </li>))}
          </ol>
        </div>
        <p className="mb-1 text-xs text-slate-400">{e.name}</p>

        {step === 0 && (<section><h1 className="mb-4 text-lg font-semibold text-white">Escolha o serviço</h1>
          <ul className="space-y-2.5" role="radiogroup" aria-label="Serviço">{e.services.map((s) => (
            <li key={s.id}><button role="radio" aria-checked={serviceId === s.id} onClick={() => { setServiceId(s.id); setProId(null); setDay(null); setSlot(null) }} className={cx('flex w-full items-center gap-3 rounded-xl border p-3 text-left transition', serviceId === s.id ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 bg-ink-850/60 hover:border-white/25')}>
              <Avatar src={s.imageUrl} name={s.name} size={44} /><span className="min-w-0 flex-1"><span className="block truncate font-medium text-white">{s.name}</span><span className="text-sm text-slate-400">{brl(s.priceCents)} • {duration(s.durationMinutes)}</span></span>
              <span className={cx('grid h-5 w-5 place-items-center rounded-full border', serviceId === s.id ? 'border-brand-500 bg-brand-500' : 'border-white/25')}>{serviceId === s.id && <Check className="h-3 w-3 text-white" />}</span></button></li>))}</ul></section>)}

        {step === 1 && (<section><h1 className="mb-4 text-lg font-semibold text-white">Escolha o profissional</h1>
          {pros.length === 0 ? <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">Nenhum profissional disponível para este serviço no momento.</p> : (
            <ul className="space-y-2.5" role="radiogroup" aria-label="Profissional">
              <li><button role="radio" aria-checked={proId === ANY} onClick={() => { setProId(ANY); setSlot(null) }} className={cx('flex w-full items-center gap-3 rounded-xl border p-3 text-left transition', proId === ANY ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 bg-ink-850/60 hover:border-white/25')}><span className="grid h-11 w-11 place-items-center rounded-full bg-brand-500/20 text-brand-300"><Users className="h-5 w-5" /></span><span className="flex-1"><span className="block font-medium text-white">Qualquer profissional</span><span className="text-sm text-slate-400">Mais horários disponíveis</span></span></button></li>
              {pros.map((p) => (<li key={p.id}><button role="radio" aria-checked={proId === p.id} onClick={() => { setProId(p.id); setSlot(null) }} className={cx('flex w-full items-center gap-3 rounded-xl border p-3 text-left transition', proId === p.id ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 bg-ink-850/60 hover:border-white/25')}><Avatar src={p.photoUrl} name={p.name} size={44} /><span className="flex-1"><span className="block font-medium text-white">{p.name}</span>{p.specialty && <span className="text-sm text-slate-400">{p.specialty}</span>}</span></button></li>))}
            </ul>)}</section>)}

        {step === 2 && (<section><h1 className="mb-4 text-lg font-semibold text-white">Escolha a data</h1>
          <div className="mb-3 flex items-center justify-between"><button onClick={() => setMonth(addMonths(first, -1))} disabled={first <= startOfMonth(today)} aria-label="Mês anterior" className="rounded-lg p-2 text-slate-300 hover:bg-white/10 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
            <span className="font-medium text-white">{fmtMonth(first)}</span>
            <button onClick={() => setMonth(addMonths(first, 1))} disabled={addMonths(first, 1) > maxDay} aria-label="Próximo mês" className="rounded-lg p-2 text-slate-300 hover:bg-white/10 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button></div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-slate-400">{[1, 2, 3, 4, 5, 6, 0].map((w) => <span key={w} className="py-1">{WEEKDAYS_SHORT[w]}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">{cells.map((d) => { const off = d < today || d > maxDay; const other = d.slice(0, 7) !== first.slice(0, 7); return (
            <button key={d} disabled={off} aria-pressed={day === d} aria-label={fmtDayLong(d)} onClick={() => { setDay(d); setSlot(null) }} className={cx('aspect-square rounded-xl text-sm transition', day === d ? 'bg-brand-600 font-semibold text-white shadow-glow' : off ? 'text-slate-700' : 'text-slate-200 hover:bg-white/10', other && !off && 'opacity-40', d === today && day !== d && 'ring-1 ring-brand-500/50')}>{dayNumber(d)}</button>) })}</div></section>)}

        {step === 3 && (<section><h1 className="mb-1 text-lg font-semibold text-white">Escolha o horário</h1><p className="mb-4 text-sm capitalize text-slate-400">{day && fmtDayLong(day)}</p>
          {slots.loading && !slots.data ? <Spinner label="Buscando horários…" /> : slots.error ? <ErrorBox message={slots.error} onRetry={slots.reload} /> : (slots.data?.length ?? 0) === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">Não há horários disponíveis neste dia.<br /><button onClick={() => setStep(2)} className="mt-2 font-medium text-brand-400 hover:underline">Escolher outra data</button></div>
          ) : <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.data!.map((s) => (<button key={s.startsAt} aria-pressed={slot?.startsAt === s.startsAt} onClick={() => setSlot(s)} className={cx('rounded-xl border py-2.5 text-sm font-medium transition', slot?.startsAt === s.startsAt ? 'border-brand-500 bg-brand-500/25 text-white shadow-glow' : 'border-white/10 bg-ink-850/60 text-slate-200 hover:border-white/30')}>{s.time}</button>))}</div>}</section>)}

        {step === 4 && (<section><h1 className="mb-4 text-lg font-semibold text-white">Seus dados</h1>
          <div className="space-y-4">
            <Field label="Nome" error={errs.name}>{(id) => <input id={id} className="input" autoComplete="name" value={name} onChange={(x) => setName(x.target.value)} />}</Field>
            <Field label="Telefone (WhatsApp)" error={errs.phone}>{(id) => <PhoneInput id={id} autoComplete="tel" value={phone} onChange={setPhone} />}</Field>
            <Field label="E-mail (opcional)" error={errs.email}>{(id) => <input id={id} type="email" className="input" autoComplete="email" value={email} onChange={(x) => setEmail(x.target.value)} />}</Field></div></section>)}

        {step === 5 && service && slot && (<form onSubmit={confirm}><h1 className="mb-4 text-lg font-semibold text-white">Revise e confirme</h1>
          <dl className="divide-y divide-white/10 rounded-xl border border-white/10 bg-ink-850/60 px-4 text-sm">
            {[['Serviço', service.name], ['Profissional', pro?.name ?? (slot.professionalIds.length === 1 ? e.professionals.find((p) => p.id === slot.professionalIds[0])?.name ?? 'A definir' : 'Qualquer profissional')], ['Data', fmtDayLong(dayOf(slot.startsAt, tz))], ['Horário', timeOf(slot.startsAt, tz)], ['Duração', duration(service.durationMinutes)], ['Valor', brl(service.priceCents)], ['Cliente', `${name} • ${phone}`]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-slate-400">{k}</dt><dd className="text-right text-white">{v}</dd></div>))}</dl>
          <p className="mt-3 text-xs text-slate-400">O pagamento é feito diretamente no estabelecimento.</p>
          <Button type="submit" full className="mt-5" loading={busy}>Confirmar agendamento</Button></form>)}

        {step < 5 && <Button full className="mt-6" disabled={!canNext} onClick={next}>Próximo</Button>}
      </div>
    </PublicShell>
  )
}
