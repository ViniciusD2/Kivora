import { Link } from 'react-router-dom'
import { CalendarX } from 'lucide-react'
import { publicApi } from '../../lib/api'
import { brl } from '../../lib/format'
import { getTokens } from '../../lib/myBookings'
import type { PublicBooking } from '../../lib/types'
import { PublicShell } from '../../components/PublicShell'
import { useQuery } from '../../hooks/useQuery'
import { Empty, Spinner, StatusBadge } from '../../components/ui'

const fmt = (iso: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Belem' }).format(new Date(iso))

export default function MyBookingsPage() {
  const { data, loading } = useQuery(async () => {
    const r = await Promise.allSettled(getTokens().map((t) => publicApi.get<PublicBooking>(`/api/public/appointments/${t}`)))
    return r.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : [])).sort((a, b) => b.startsAt.localeCompare(a.startsAt))
  }, [])

  return (
    <PublicShell>
      <h1 className="mb-1 text-xl font-semibold text-white">Meus agendamentos</h1>
      <p className="mb-5 text-sm text-slate-400">Mostramos os agendamentos feitos neste aparelho.</p>
      {loading && !data ? <Spinner /> : !data || data.length === 0 ? <Empty title="Nenhum agendamento por aqui" text="Quando você agendar neste aparelho, ele aparecerá nesta lista." icon={<CalendarX className="h-6 w-6" />} /> : (
        <ul className="space-y-3">{data.map((b) => (
          <li key={b.token}><Link to={`/agendamento/${b.token}`} className="card flex items-center gap-3 p-4 transition hover:border-brand-500/40">
            <div className="min-w-0 flex-1"><p className="truncate font-medium text-white">{b.serviceName}</p><p className="truncate text-xs text-slate-400">{b.establishmentName} • {b.professionalName}</p><p className="mt-0.5 text-xs text-slate-400">{fmt(b.startsAt)} • {brl(b.priceCents)}</p></div>
            <StatusBadge status={b.status} /></Link></li>))}</ul>)}
    </PublicShell>
  )
}
