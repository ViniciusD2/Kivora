import { Link } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { QRCodeSVG } from 'qrcode.react'
import { CalendarDays, Check, Copy, ExternalLink, MessageCircle, Percent, Scissors, UserRound, Users } from 'lucide-react'
import { api } from '../../lib/api'
import type { Dashboard } from '../../lib/types'
import { WEEKDAYS_SHORT } from '../../lib/format'
import { dayNumber, timeOf, weekdayOf, dayOf, fmtDayShort } from '../../lib/dates'
import { useAuth } from '../../components/AuthContext'
import { useToast } from '../../components/Toast'
import { useQuery } from '../../hooks/useQuery'
import type { Service, Professional } from '../../lib/types'
import { Empty, ErrorBox, Spinner, StatusBadge } from '../../components/ui'

function Stat({ label, value, icon: I, sub }: { label: string; value: string | number; icon: typeof Users; sub?: string }) {
  return (
    <div className="card bg-gradient-to-br from-ink-700/80 to-ink-800/80 p-4 transition hover:-translate-y-0.5 hover:border-brand-500/40 sm:p-5">
      <div className="flex items-center justify-between text-slate-400"><span className="text-xs">{label}</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/15"><I className="h-4 w-4 text-brand-400" /></span></div>
      <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
      {sub && <p className="mt-1 text-[11px] text-slate-400">{sub}</p>}
    </div>
  )
}

export default function DashboardPage() {
  const { est } = useAuth()
  const toast = useToast()
  const { data, error, loading, reload } = useQuery(() => api.get<Dashboard>('/api/admin/dashboard'), [])
  const svc = useQuery(() => api.get<Service[]>('/api/admin/services'), [])
  const pros = useQuery(() => api.get<Professional[]>('/api/admin/professionals'), [])
  const tz = est!.timezone
  const link = `${window.location.origin}/agendar/${est!.slug}`

  async function copy() {
    try { await navigator.clipboard.writeText(link); toast.ok('Link copiado!') } catch { toast.err('Não foi possível copiar. Copie manualmente.') }
  }

  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorBox message={error ?? 'Erro ao carregar.'} onRetry={reload} />

  const chart = data.week.map((d) => ({ name: WEEKDAYS_SHORT[weekdayOf(d.day)], total: d.total, day: d.day }))
  const weekTotal = data.week.reduce((s, d) => s + d.total, 0)
  const steps = [
    { done: (svc.data?.length ?? 0) > 0, label: 'Cadastre seu primeiro serviço', to: '/app/servicos' },
    { done: (pros.data?.length ?? 0) > 0, label: 'Cadastre um profissional', to: '/app/profissionais' },
    { done: !!est!.logoUrl, label: 'Adicione a logo do negócio', to: '/app/configuracoes' },
    { done: weekTotal > 0 || data.upcoming.length > 0, label: 'Receba o primeiro agendamento', to: '/app/agenda' },
  ]
  const doneCount = steps.filter((s) => s.done).length
  const wa = `https://wa.me/?text=${encodeURIComponent(`Agende seu horário em ${est!.name}: ${link}`)}`
  const shortcuts = [
    { to: '/app/servicos', label: 'Serviços', icon: Scissors }, { to: '/app/profissionais', label: 'Profissionais', icon: UserRound },
    { to: '/app/clientes', label: 'Clientes', icon: Users }, { to: '/app/agenda', label: 'Agenda', icon: CalendarDays },
  ]

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white sm:text-2xl">Olá, {est!.name}!</h1>
        <p className="mt-1 text-sm text-slate-400">Aqui está um resumo do seu negócio.</p>
      </div>

      {svc.data && pros.data && doneCount < steps.length && (
        <section className="card border-brand-500/30 bg-gradient-to-r from-brand-700/25 to-ink-800/80 p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Primeiros passos</h2><span className="text-xs text-slate-300">{doneCount}/{steps.length} concluídos</span></div>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {steps.map((s) => (
              <li key={s.label}><Link to={s.to} className="flex items-center gap-3 rounded-xl bg-ink-900/40 px-3 py-2.5 text-sm hover:bg-white/5">
                <span className={`grid h-5 w-5 place-items-center rounded-full ${s.done ? 'bg-emerald-500 text-white' : 'border border-white/25'}`}>{s.done && <Check className="h-3 w-3" />}</span>
                <span className={s.done ? 'text-slate-400 line-through' : 'text-slate-100'}>{s.label}</span></Link></li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Stat label="Hoje" value={data.todayCount} icon={CalendarDays} sub="agendamentos" />
        <Stat label="Clientes ativos" value={data.activeCustomers} icon={Users} sub="últimos 90 dias" />
        <Stat label="Taxa de ocupação" value={`${data.occupancyPercent}%`} icon={Percent} sub="nesta semana" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Agendamentos da semana <span className="ml-1 font-normal text-slate-400">({weekTotal})</span></h2><Link to="/app/agenda" className="text-xs font-medium text-brand-400 hover:text-brand-300">Ver todos</Link></div>
          {weekTotal === 0 ? <div className="grid h-56 place-items-center text-center"><div><CalendarDays className="mx-auto mb-2 h-8 w-8 text-brand-400/70" /><p className="text-sm font-medium text-white">Sem agendamentos nesta semana</p><p className="mt-1 text-xs text-slate-400">Compartilhe seu link para receber reservas.</p></div></div> :
          <div className="h-56" role="img" aria-label="Gráfico de agendamentos por dia da semana">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs><linearGradient id="kv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b5cf6" stopOpacity={0.55} /><stop offset="1" stopColor="#8b5cf6" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#1a2347', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, fontSize: 12 }} labelFormatter={(_, p) => (p?.[0]?.payload?.day ? fmtDayShort(p[0].payload.day) : '')} formatter={(v) => [v as number, 'Agendamentos']} />
                <Area type="monotone" dataKey="total" stroke="#a78bfa" strokeWidth={2.5} fill="url(#kv)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>}
        </section>

        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Próximos agendamentos</h2><Link to="/app/agenda" className="text-xs font-medium text-brand-400 hover:text-brand-300">Ver todos</Link></div>
          {data.upcoming.length === 0 ? <Empty title="Nenhum agendamento próximo" text="Quando houver novas reservas, elas aparecem aqui." icon={<CalendarDays className="h-6 w-6" />} /> : (
            <ul className="space-y-2.5">
              {data.upcoming.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-ink-850/70 p-3">
                  <div className="w-14 shrink-0 rounded-lg bg-brand-500/15 py-1.5 text-center"><p className="text-sm font-semibold text-white">{timeOf(a.startsAt, tz)}</p><p className="text-[10px] text-slate-400">{String(dayNumber(dayOf(a.startsAt, tz))).padStart(2, '0')}/{dayOf(a.startsAt, tz).slice(5, 7)}</p></div>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{a.serviceName}</p><p className="truncate text-xs text-slate-400">{a.customerName}</p></div>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Atalhos</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {shortcuts.map(({ to, label, icon: I }) => (
              <Link key={to} to={to} className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-ink-850/60 p-4 text-sm text-slate-200 transition hover:border-brand-500/50 hover:bg-brand-500/10">
                <I className="h-5 w-5 text-brand-400" />{label}
              </Link>
            ))}
          </div>
        </section>
        <section className="card p-5">
          <h2 className="mb-1 text-sm font-semibold text-white">Seu link de agendamento</h2>
          <p className="mb-3 text-xs text-slate-400">Compartilhe com seus clientes para receber reservas online.</p>
          <div className="mb-3 flex items-center gap-4"><div className="rounded-xl bg-white p-2"><QRCodeSVG value={link} size={92} /></div><p className="text-xs text-slate-300">Aponte a câmera para abrir a página. Imprima e deixe no balcão.</p></div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-850 p-2 pl-3"><span className="min-w-0 flex-1 truncate text-xs text-slate-300">{link}</span>
            <button onClick={() => void copy()} aria-label="Copiar link" className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><Copy className="h-4 w-4" /></button>
            <a href={link} target="_blank" rel="noreferrer" aria-label="Abrir página pública" className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><ExternalLink className="h-4 w-4" /></a>
          </div>
          <a href={wa} target="_blank" rel="noreferrer" className="btn mt-3 w-full bg-emerald-600/90 text-white hover:bg-emerald-500"><MessageCircle className="h-4 w-4" />Enviar pelo WhatsApp</a>
        </section>
      </div>
    </div>
  )
}
