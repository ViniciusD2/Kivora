import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, Clock } from 'lucide-react'
import { errMsg, publicApi } from '../../lib/api'
import { brl } from '../../lib/format'
import { dayOf, fmtDayLong, timeOf } from '../../lib/dates'
import type { PublicBooking, PublicEstablishment } from '../../lib/types'
import { PublicShell } from '../../components/PublicShell'
import { useToast } from '../../components/Toast'
import { useQuery } from '../../hooks/useQuery'
import { Button, ConfirmDialog, ErrorBox, Spinner, StatusBadge } from '../../components/ui'

export default function BookingConfirmationPage() {
  const { token = '' } = useParams()
  const toast = useToast()
  const { data: b, error, loading, reload, setData } = useQuery(() => publicApi.get<PublicBooking>(`/api/public/appointments/${encodeURIComponent(token)}`), [token])
  const est = useQuery(() => publicApi.get<PublicEstablishment>(`/api/public/establishments/${encodeURIComponent(b!.establishmentSlug)}`), [b?.establishmentSlug], Boolean(b))
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const tz = est.data?.timezone ?? 'America/Belem'

  async function cancel() {
    setBusy(true)
    try { setData(await publicApi.post<PublicBooking>(`/api/public/appointments/${encodeURIComponent(token)}/cancel`)); toast.ok('Agendamento cancelado.') }
    catch (x) { toast.err(errMsg(x)) } finally { setBusy(false); setConfirming(false) }
  }

  if (loading && !b) return <PublicShell><Spinner /></PublicShell>
  if (error || !b) return <PublicShell><ErrorBox message={error ?? 'Agendamento não encontrado.'} onRetry={reload} /></PublicShell>
  const cancelled = b.status === 'cancelled'
  const pending = b.status === 'pending'
  const canCancel = (b.status === 'pending' || b.status === 'confirmed') && new Date(b.startsAt) > new Date()
  const rows: [string, string][] = [['Serviço', b.serviceName], ['Profissional', b.professionalName], ['Data', fmtDayLong(dayOf(b.startsAt, tz))], ['Horário', timeOf(b.startsAt, tz)], ['Valor', brl(b.priceCents)], ['Estabelecimento', b.establishmentName]]

  return (
    <PublicShell>
      <div className="card animate-fade-up p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <span className={`grid h-16 w-16 place-items-center rounded-full ring-2 ${cancelled ? 'bg-rose-500/10 text-rose-300 ring-rose-500/40' : pending ? 'bg-amber-500/10 text-amber-300 ring-amber-500/40' : 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/40'}`}>{pending ? <Clock className="h-7 w-7" /> : <Check className="h-7 w-7" />}</span>
          <h1 className="mt-4 text-xl font-semibold text-white">{cancelled ? 'Agendamento cancelado' : pending ? 'Agendamento solicitado!' : 'Agendamento confirmado!'}</h1>
          <p className="mt-1 text-sm text-slate-400">{cancelled ? 'Este horário foi liberado.' : pending ? 'Seu horário foi reservado e aguarda confirmação do estabelecimento.' : 'Seu horário foi reservado com sucesso.'}</p>
          <div className="mt-2"><StatusBadge status={b.status} /></div>
        </div>
        <dl className="mt-6 divide-y divide-white/10 rounded-xl border border-white/10 bg-ink-850/60 px-4 text-sm">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-slate-400">{k}</dt><dd className="text-right text-white first-letter:uppercase">{v}</dd></div>)}
        </dl>
        <div className="mt-6 space-y-2.5">
          <Link to="/meus-agendamentos" className="block"><Button full>Ver meus agendamentos</Button></Link>
          <Link to={`/agendar/${b.establishmentSlug}`} className="block"><Button full variant="ghost">Voltar para a página inicial</Button></Link>
          {canCancel && <Button full variant="ghost" className="!text-rose-300" onClick={() => setConfirming(true)}>Cancelar agendamento</Button>}
        </div>
      </div>
      <ConfirmDialog open={confirming} title="Cancelar agendamento" confirmLabel="Cancelar agendamento" loading={busy} message="Tem certeza? O horário será liberado para outras pessoas." onConfirm={() => void cancel()} onClose={() => setConfirming(false)} />
    </PublicShell>
  )
}
