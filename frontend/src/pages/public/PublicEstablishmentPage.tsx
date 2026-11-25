import { Link, useParams } from 'react-router-dom'
import { CalendarCheck, MapPin, Phone } from 'lucide-react'
import { publicApi } from '../../lib/api'
import { brl, duration, formatPhone } from '../../lib/format'
import type { PublicEstablishment } from '../../lib/types'
import { PublicShell } from '../../components/PublicShell'
import { useQuery } from '../../hooks/useQuery'
import { Avatar, Button, Empty, ErrorBox, Spinner } from '../../components/ui'

export default function PublicEstablishmentPage() {
  const { slug = '' } = useParams()
  const { data: e, error, loading, reload } = useQuery(() => publicApi.get<PublicEstablishment>(`/api/public/establishments/${encodeURIComponent(slug)}`), [slug])

  return (
    <PublicShell wide>
      {loading && !e ? <Spinner /> : error || !e ? <ErrorBox message={error ?? 'Estabelecimento não encontrado.'} onRetry={reload} /> : (
        <div className="animate-fade-up space-y-8">
          <section className="card overflow-hidden">
            <div className="relative h-40 bg-gradient-to-br from-brand-700/50 via-ink-800 to-ink-950 sm:h-56">
              {e.coverUrl && <img src={e.coverUrl} alt="" className="h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/40 to-transparent" />
            </div>
            <div className="relative px-5 pb-6 sm:px-8">
              <div className="-mt-10 flex items-end gap-4"><Avatar src={e.logoUrl} name={e.name} size={80} /></div>
              <h1 className="mt-3 text-2xl font-semibold text-white sm:text-3xl">{e.name}</h1>
              {e.description && <p className="mt-1 text-slate-300">{e.description}</p>}
              <ul className="mt-4 flex flex-wrap gap-2 text-xs text-slate-300">
                <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5"><CalendarCheck className="h-3.5 w-3.5 text-brand-400" />Agendamento online</li>
                {e.address && <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5"><MapPin className="h-3.5 w-3.5 text-brand-400" />{e.address}</li>}
                {e.phone && <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5"><Phone className="h-3.5 w-3.5 text-brand-400" />{formatPhone(e.phone)}</li>}
              </ul>
            </div>
          </section>

          <section aria-labelledby="svc">
            <div className="mb-3 flex items-center justify-between"><h2 id="svc" className="text-lg font-semibold text-white">Serviços</h2><Link to="/meus-agendamentos" className="text-xs font-medium text-brand-400 hover:text-brand-300">Meus agendamentos</Link></div>
            {e.services.length === 0 ? <Empty title="Nenhum serviço disponível" text="Este estabelecimento ainda não publicou serviços para agendamento online." /> : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {e.services.map((s) => (
                  <li key={s.id} className="card flex flex-col gap-3 p-4">
                    <div className="flex items-center gap-3"><Avatar src={s.imageUrl} name={s.name} size={48} /><div className="min-w-0"><p className="truncate font-medium text-white">{s.name}</p><p className="text-sm text-slate-400">{brl(s.priceCents)} • {duration(s.durationMinutes)}</p></div></div>
                    {s.description && <p className="line-clamp-2 text-xs text-slate-400">{s.description}</p>}
                    <Link to={`/agendar/${e.slug}/reservar?servico=${s.id}`} className="mt-auto"><Button full>Agendar</Button></Link>
                  </li>))}
              </ul>)}
          </section>

          {e.professionals.length > 0 && (
            <section aria-labelledby="pros">
              <h2 id="pros" className="mb-3 text-lg font-semibold text-white">Profissionais</h2>
              <ul className="flex flex-wrap gap-3">{e.professionals.map((p) => (
                <li key={p.id} className="card flex items-center gap-3 p-3 pr-5"><Avatar src={p.photoUrl} name={p.name} size={44} /><div><p className="text-sm font-medium text-white">{p.name}</p>{p.specialty && <p className="text-xs text-slate-400">{p.specialty}</p>}</div></li>))}</ul>
            </section>)}
        </div>
      )}
    </PublicShell>
  )
}
