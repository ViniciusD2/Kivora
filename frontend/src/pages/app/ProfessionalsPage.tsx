import { FormEvent, useState } from 'react'
import { Pencil, Plus, Trash2, UserRound } from 'lucide-react'
import { ApiError, api, errMsg } from '../../lib/api'
import { formatPhone, titleCase } from '../../lib/format'
import type { Hours, Professional, ProfessionalInput, Service } from '../../lib/types'
import { useAuth } from '../../components/AuthContext'
import { HoursEditor, defaultHours, fillWeek, toPayload, validateWeek } from '../../components/HoursEditor'
import { ImageField } from '../../components/ImageField'
import { useToast } from '../../components/Toast'
import { useQuery } from '../../hooks/useQuery'
import { Avatar, Button, ConfirmDialog, Empty, ErrorBox, Field, Modal, PageHeader, PhoneInput, Spinner, Switch } from '../../components/ui'

function ProfessionalForm({ initial, services, onClose, onSaved }: { initial: Professional | null; services: Service[]; onClose: () => void; onSaved: () => void }) {
  const { est } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(initial?.name ?? '')
  const [specialty, setSpecialty] = useState(initial?.specialty ?? '')
  const [phone, setPhone] = useState(initial?.phone ?? '')
  const [email, setEmail] = useState(initial?.email ?? '')
  const [photoUrl, setPhotoUrl] = useState(initial?.photoUrl)
  const [active, setActive] = useState(initial?.active ?? true)
  const [serviceIds, setServiceIds] = useState<string[]>(initial?.serviceIds ?? [])
  const [custom, setCustom] = useState(false)
  const [week, setWeek] = useState<Hours[]>(defaultHours())
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const hours = useQuery(() => (initial ? api.get<Hours[]>(`/api/admin/professionals/${initial.id}/hours`) : Promise.resolve<Hours[]>([])), [initial?.id])

  // Carrega horários individuais existentes uma vez
  const [loadedHours, setLoadedHours] = useState(false)
  if (!loadedHours && hours.data) {
    setLoadedHours(true)
    if (hours.data.length > 0) { setCustom(true); setWeek(fillWeek(hours.data)) }
  }

  const toggleService = (id: string) => setServiceIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (name.trim().length < 2) er.name = 'Informe o nome do profissional.'
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) er.email = 'E-mail inválido.'
    const hErr = custom ? validateWeek(week) : null
    if (hErr) er.hours = hErr
    setErr(er)
    if (Object.keys(er).length) return
    const body: ProfessionalInput = { name: titleCase(name), specialty: specialty.trim() || undefined, phone: phone.trim() || undefined, email: email.trim() || undefined, photoUrl, active, serviceIds }
    setBusy(true)
    try {
      const saved = initial ? await api.put<Professional>(`/api/admin/professionals/${initial.id}`, body) : await api.post<Professional>('/api/admin/professionals', body)
      if (custom) await api.put(`/api/admin/professionals/${saved.id}/hours`, toPayload(week))
      else if (initial) await api.del(`/api/admin/professionals/${saved.id}/hours`)
      toast.ok(initial ? 'Profissional atualizado.' : 'Profissional cadastrado.'); onSaved()
    } catch (x) {
      if (x instanceof ApiError && x.fields) setErr(x.fields); else toast.err(errMsg(x))
    } finally { setBusy(false) }
  }

  return (
    <Modal open wide onClose={onClose} title={initial ? 'Editar profissional' : 'Novo profissional'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" form="pro-form" loading={busy}>Salvar</Button></>}>
      <form id="pro-form" onSubmit={submit} className="space-y-5" noValidate>
        <ImageField label="Foto" round value={photoUrl} onChange={setPhotoUrl} establishmentId={est!.id} folder="professionals" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" error={err.name}>{(id) => <input id={id} className="input" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Especialidade">{(id) => <input id={id} className="input" value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Ex.: Cabeleireira" />}</Field>
          <Field label="Telefone">{(id) => <PhoneInput id={id} value={phone} onChange={setPhone} />}</Field>
          <Field label="E-mail" error={err.email}>{(id) => <input id={id} type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-slate-300">Serviços que realiza</legend>
          {services.length === 0 ? <p className="text-sm text-slate-400">Cadastre serviços primeiro para associá-los.</p> : (
            <div className="flex flex-wrap gap-2">
              {services.map((s) => {
                const on = serviceIds.includes(s.id)
                return <button type="button" key={s.id} aria-pressed={on} onClick={() => toggleService(s.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${on ? 'border-brand-500 bg-brand-500/20 text-white' : 'border-white/10 text-slate-400 hover:border-white/25'} ${s.active ? '' : 'opacity-60'}`}>{s.name}</button>
              })}
            </div>
          )}
        </fieldset>
        <div className="rounded-xl border border-white/10 bg-ink-850/40 p-3">
          <div className="flex items-center justify-between gap-3"><div><p className="text-sm font-medium text-white">Horário individual</p><p className="text-xs text-slate-400">Desligado: segue o horário do estabelecimento.</p></div><Switch checked={custom} onChange={setCustom} label="Horário individual" /></div>
          {custom && <div className="mt-4"><HoursEditor value={week} onChange={setWeek} offLabel="Folga" />{err.hours && <p className="mt-2 text-xs text-rose-400" role="alert">{err.hours}</p>}<p className="mt-2 text-xs text-slate-400">O profissional só atende dentro do horário do estabelecimento, mesmo que o individual seja maior.</p></div>}
        </div>
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-ink-850/60 p-3"><span className="text-sm text-slate-200">Profissional ativo</span><Switch checked={active} onChange={setActive} label="Ativo" /></div>
      </form>
    </Modal>
  )
}

export default function ProfessionalsPage() {
  const toast = useToast()
  const pros = useQuery(() => api.get<Professional[]>('/api/admin/professionals'), [])
  const svcs = useQuery(() => api.get<Service[]>('/api/admin/services'), [])
  const [editing, setEditing] = useState<Professional | null | 'new'>(null)
  const [deleting, setDeleting] = useState<Professional | null>(null)
  const [delBusy, setDelBusy] = useState(false)
  const nameOf = (id: string) => svcs.data?.find((s) => s.id === id)?.name

  async function toggle(p: Professional, active: boolean) {
    pros.setData((d) => d && d.map((x) => (x.id === p.id ? { ...x, active } : x)))
    try { await api.patch(`/api/admin/professionals/${p.id}/active`, { active }) } catch (x) { toast.err(errMsg(x)); void pros.reload() }
  }
  async function remove() {
    if (!deleting) return
    setDelBusy(true)
    try { await api.del(`/api/admin/professionals/${deleting.id}`); toast.ok('Profissional excluído.'); setDeleting(null); void pros.reload() }
    catch (x) { toast.err(errMsg(x)); setDeleting(null) } finally { setDelBusy(false) }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="Profissionais" subtitle="Gerencie sua equipe." action={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Novo profissional</Button>} />
      {(pros.loading && !pros.data) || (svcs.loading && !svcs.data) ? <Spinner /> : pros.error && !pros.data ? <ErrorBox message={pros.error} onRetry={pros.reload} /> : pros.data && pros.data.length === 0 ? (
        <Empty title="Nenhum profissional cadastrado" text="Cadastre sua equipe para receber agendamentos." icon={<UserRound className="h-6 w-6" />} action={<Button onClick={() => setEditing('new')}>Cadastrar profissional</Button>} />
      ) : (
        <ul className="space-y-3">
          {pros.data?.map((p) => (
            <li key={p.id} className="card flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
              <Avatar src={p.photoUrl} name={p.name} size={52} />
              <div className="min-w-0 flex-1">
                <p className={`truncate font-medium ${p.active ? 'text-white' : 'text-slate-400'}`}>{p.name}</p>
                <p className="truncate text-sm text-slate-400">{[p.specialty, formatPhone(p.phone)].filter(Boolean).join(' • ') || '—'}</p>
                <p className="mt-0.5 truncate text-xs text-slate-400">{p.serviceIds.length ? p.serviceIds.map(nameOf).filter(Boolean).join(', ') : 'Nenhum serviço associado'}</p>
              </div>
              <Switch checked={p.active} onChange={(v) => void toggle(p, v)} label={`${p.name} ativo`} />
              <button onClick={() => setEditing(p)} aria-label={`Editar ${p.name}`} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><Pencil className="h-4 w-4" /></button>
              <button onClick={() => setDeleting(p)} aria-label={`Excluir ${p.name}`} className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {editing && <ProfessionalForm initial={editing === 'new' ? null : editing} services={svcs.data ?? []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void pros.reload() }} />}
      <ConfirmDialog open={!!deleting} title="Excluir profissional" loading={delBusy} message={`Excluir "${deleting?.name}"? Se houver agendamentos vinculados, será preciso apenas desativá-lo.`} onConfirm={() => void remove()} onClose={() => setDeleting(null)} />
    </div>
  )
}
