import { FormEvent, useEffect, useState } from 'react'
import { Copy, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { ApiError, api, errMsg } from '../../lib/api'
import { CATEGORIES, slugify } from '../../lib/format'
import { addDays, dayOf, fmtDateTime, fmtDayShort, todayIn, zonedToIso } from '../../lib/dates'
import type { Block, Establishment, Hours, Professional } from '../../lib/types'
import { useAuth } from '../../components/AuthContext'
import { HoursEditor, fillWeek, toPayload, validateWeek } from '../../components/HoursEditor'
import { ImageField } from '../../components/ImageField'
import { useToast } from '../../components/Toast'
import { useQuery } from '../../hooks/useQuery'
import { Button, ConfirmDialog, Empty, ErrorBox, Field, Modal, PageHeader, PhoneInput, Spinner, cx } from '../../components/ui'

type Tab = 'negocio' | 'horarios' | 'bloqueios'

function BusinessTab() {
  const { est, refresh } = useAuth()
  const toast = useToast()
  const e = est!
  const [f, setF] = useState({ name: e.name, category: e.category, description: e.description ?? '', address: e.address ?? '', phone: e.phone ?? '', email: e.email ?? '', slug: e.slug, logoUrl: e.logoUrl, coverUrl: e.coverUrl })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const link = `${window.location.origin}/agendar/${e.slug}`
  const cats = CATEGORIES.includes(f.category) ? CATEGORIES : [f.category, ...CATEGORIES]

  async function save(ev: FormEvent) {
    ev.preventDefault()
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.name = 'Informe o nome do negócio.'
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) er.email = 'E-mail inválido.'
    setErr(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      await api.put<Establishment>('/api/admin/establishment', { ...f, name: f.name.trim() })
      await refresh(); toast.ok('Informações salvas.')
    } catch (x) { if (x instanceof ApiError && x.fields) setErr(x.fields); else toast.err(errMsg(x)) }
    finally { setBusy(false) }
  }
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }))

  return (
    <form onSubmit={save} className="space-y-6" noValidate>
      <section className="card p-5">
        <h2 className="mb-1 text-sm font-semibold text-white">Link público de agendamento</h2>
        <p className="mb-3 text-xs text-slate-400">Compartilhe este endereço com seus clientes (WhatsApp, Instagram, etc.).</p>
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-850 p-2 pl-3"><span className="min-w-0 flex-1 truncate text-sm text-slate-200">{link}</span>
          <button type="button" aria-label="Copiar link" onClick={() => navigator.clipboard.writeText(link).then(() => toast.ok('Link copiado!'), () => toast.err('Não foi possível copiar.'))} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><Copy className="h-4 w-4" /></button>
          <a href={link} target="_blank" rel="noreferrer" aria-label="Abrir" className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><ExternalLink className="h-4 w-4" /></a></div>
      </section>
      <section className="card space-y-4 p-5">
        <h2 className="text-sm font-semibold text-white">Dados do negócio</h2>
        <div className="grid gap-5 sm:grid-cols-2"><ImageField label="Logotipo" round value={f.logoUrl} onChange={(u) => set('logoUrl', u)} establishmentId={e.id} folder="logo" />
          <ImageField label="Imagem de capa" wide value={f.coverUrl} onChange={(u) => set('coverUrl', u)} establishmentId={e.id} folder="cover" /></div>
        <Field label="Endereço público (link)" error={err.slug} hint="Só letras minúsculas, números e hífen. Se mudar, o link antigo deixa de funcionar — avise seus clientes.">{(id) => <div className="flex items-center rounded-xl border border-white/10 bg-ink-850 focus-within:border-brand-500"><span className="select-none pl-3.5 text-sm text-slate-400">{window.location.host}/agendar/</span><input id={id} className="w-full bg-transparent py-2.5 pr-3 text-sm text-slate-100 outline-none" value={f.slug} maxLength={60} onChange={(x) => set('slug', slugify(x.target.value))} /></div>}</Field>
        <Field label="Nome do negócio" error={err.name}>{(id) => <input id={id} className="input" value={f.name} onChange={(x) => set('name', x.target.value)} />}</Field>
        <Field label="Categoria">{(id) => <select id={id} className="input" value={f.category} onChange={(x) => set('category', x.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select>}</Field>
        <Field label="Descrição">{(id) => <textarea id={id} rows={3} maxLength={600} className="input resize-none" value={f.description} onChange={(x) => set('description', x.target.value)} />}</Field>
        <Field label="Endereço">{(id) => <input id={id} className="input" value={f.address} onChange={(x) => set('address', x.target.value)} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Telefone">{(id) => <PhoneInput id={id} value={f.phone} onChange={(v) => set('phone', v)} />}</Field>
          <Field label="E-mail" error={err.email}>{(id) => <input id={id} type="email" className="input" value={f.email} onChange={(x) => set('email', x.target.value)} />}</Field></div>
        <Button type="submit" loading={busy}>Salvar</Button>
      </section>
    </form>
  )
}

function HoursTab() {
  const toast = useToast()
  const { data, error, loading, reload } = useQuery(() => api.get<Hours[]>('/api/admin/business-hours'), [])
  const [week, setWeek] = useState<Hours[] | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (data) setWeek(fillWeek(data)) }, [data])
  if (loading && !week) return <Spinner />
  if (error || !week) return <ErrorBox message={error ?? 'Erro'} onRetry={reload} />

  async function save() {
    const m = validateWeek(week!)
    if (m) return toast.err(m)
    setBusy(true)
    try { await api.put('/api/admin/business-hours', toPayload(week!)); toast.ok('Horários salvos.'); void reload() } catch (x) { toast.err(errMsg(x)) } finally { setBusy(false) }
  }
  return (
    <section className="card p-5">
      <h2 className="text-sm font-semibold text-white">Horários de funcionamento</h2>
      <p className="mb-4 mt-1 text-xs text-slate-400">Defina os dias e horários de atendimento do seu negócio. Use o ícone de xícara para adicionar um intervalo (ex.: almoço).</p>
      <HoursEditor value={week} onChange={setWeek} />
      <Button className="mt-5" full onClick={() => void save()} loading={busy}>Salvar</Button>
    </section>
  )
}

function BlockForm({ pros, onClose, onSaved }: { pros: Professional[]; onClose: () => void; onSaved: () => void }) {
  const { est } = useAuth()
  const toast = useToast()
  const tz = est!.timezone
  const today = todayIn(tz)
  const [start, setStart] = useState(today)
  const [end, setEnd] = useState(today)
  const [allDay, setAllDay] = useState(true)
  const [t1, setT1] = useState('12:00')
  const [t2, setT2] = useState('14:00')
  const [pro, setPro] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (end < start) return toast.err('A data final deve ser igual ou posterior à inicial.')
    if (!allDay && start === end && t1 >= t2) return toast.err('O horário final deve ser depois do inicial.')
    const startsAt = zonedToIso(start, allDay ? '00:00' : t1, tz)
    const endsAt = allDay ? zonedToIso(addDays(end, 1), '00:00', tz) : zonedToIso(end, t2, tz)
    setBusy(true)
    try { await api.post('/api/admin/blocked-dates', { professionalId: pro || undefined, startsAt, endsAt, reason: reason.trim() || undefined }); toast.ok('Bloqueio criado.'); onSaved() }
    catch (x) { toast.err(errMsg(x)) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title="Novo bloqueio" footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" form="block-form" loading={busy}>Salvar</Button></>}>
      <form id="block-form" onSubmit={submit} className="space-y-4">
        <Field label="Motivo (feriado, folga, curso…)">{(id) => <input id={id} className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />}</Field>
        <Field label="Aplicar a">{(id) => <select id={id} className="input" value={pro} onChange={(e) => setPro(e.target.value)}><option value="">Todo o estabelecimento</option>{pros.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field>
        <div className="grid grid-cols-2 gap-4"><Field label="De">{(id) => <input id={id} type="date" className="input" min={today} value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value) }} />}</Field>
          <Field label="Até">{(id) => <input id={id} type="date" className="input" min={start} value={end} onChange={(e) => setEnd(e.target.value)} />}</Field></div>
        <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" className="h-4 w-4 accent-violet-600" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />Dia inteiro</label>
        {!allDay && <div className="grid grid-cols-2 gap-4"><Field label="Hora inicial">{(id) => <input id={id} type="time" className="input" value={t1} onChange={(e) => setT1(e.target.value)} />}</Field><Field label="Hora final">{(id) => <input id={id} type="time" className="input" value={t2} onChange={(e) => setT2(e.target.value)} />}</Field></div>}
      </form>
    </Modal>
  )
}

function BlocksTab() {
  const { est } = useAuth()
  const toast = useToast()
  const tz = est!.timezone
  const blocks = useQuery(() => api.get<Block[]>('/api/admin/blocked-dates'), [])
  const pros = useQuery(() => api.get<Professional[]>('/api/admin/professionals'), [])
  const [adding, setAdding] = useState(false)
  const [del, setDel] = useState<Block | null>(null)
  const [busy, setBusy] = useState(false)
  const proName = (id?: string) => (id ? pros.data?.find((p) => p.id === id)?.name ?? 'Profissional' : 'Todo o estabelecimento')

  async function remove() {
    if (!del) return
    setBusy(true)
    try { await api.del(`/api/admin/blocked-dates/${del.id}`); toast.ok('Bloqueio removido.'); setDel(null); void blocks.reload() } catch (x) { toast.err(errMsg(x)) } finally { setBusy(false) }
  }
  const range = (b: Block) => {
    const s = dayOf(b.startsAt, tz), eDay = dayOf(new Date(new Date(b.endsAt).getTime() - 1).toISOString(), tz)
    const fullDay = fmtDateTime(b.startsAt, tz).endsWith('00:00') && fmtDateTime(b.endsAt, tz).endsWith('00:00')
    return fullDay ? (s === eDay ? fmtDayShort(s) : `${fmtDayShort(s)} a ${fmtDayShort(eDay)}`) : `${fmtDateTime(b.startsAt, tz)} → ${fmtDateTime(b.endsAt, tz)}`
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3"><p className="text-sm text-slate-400">Feriados, folgas e bloqueios de horário. Nesses períodos ninguém consegue agendar.</p><Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Novo bloqueio</Button></div>
      {blocks.loading && !blocks.data ? <Spinner /> : blocks.error && !blocks.data ? <ErrorBox message={blocks.error} onRetry={blocks.reload} /> : blocks.data && blocks.data.length === 0 ? <Empty title="Nenhum bloqueio" text="Cadastre feriados ou folgas para impedir agendamentos nesses dias." /> : (
        <ul className="space-y-2.5">{blocks.data?.map((b) => (
          <li key={b.id} className="card flex items-center gap-3 p-3.5"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{b.reason || 'Bloqueio'}</p><p className="truncate text-xs text-slate-400">{range(b)} • {proName(b.professionalId)}</p></div>
            <button onClick={() => setDel(b)} aria-label="Remover bloqueio" className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button></li>))}</ul>)}
      {adding && <BlockForm pros={pros.data ?? []} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); void blocks.reload() }} />}
      <ConfirmDialog open={!!del} title="Remover bloqueio" confirmLabel="Remover" loading={busy} message="Os horários desse período voltarão a ficar disponíveis para agendamento." onConfirm={() => void remove()} onClose={() => setDel(null)} />
    </section>
  )
}

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>('negocio')
  const tabs: { id: Tab; label: string }[] = [{ id: 'negocio', label: 'Negócio' }, { id: 'horarios', label: 'Horários' }, { id: 'bloqueios', label: 'Bloqueios e folgas' }]
  return (
    <div className="animate-fade-up">
      <PageHeader title="Configurações" subtitle="Informações do negócio, horários e bloqueios." />
      <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-ink-850/60 p-1">
        {tabs.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cx('whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition', tab === t.id ? 'bg-brand-500/20 text-white' : 'text-slate-400 hover:text-white')}>{t.label}</button>)}
      </div>
      {tab === 'negocio' ? <BusinessTab /> : tab === 'horarios' ? <HoursTab /> : <BlocksTab />}
    </div>
  )
}
