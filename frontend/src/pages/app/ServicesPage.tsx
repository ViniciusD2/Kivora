import { FormEvent, useState } from 'react'
import { Pencil, Plus, Scissors, Trash2 } from 'lucide-react'
import { ApiError, api, errMsg } from '../../lib/api'
import { brl, centsToInput, duration, parseMoney } from '../../lib/format'
import type { Service, ServiceInput } from '../../lib/types'
import { useAuth } from '../../components/AuthContext'
import { ImageField } from '../../components/ImageField'
import { useToast } from '../../components/Toast'
import { useQuery } from '../../hooks/useQuery'
import { Avatar, Button, ConfirmDialog, Empty, ErrorBox, Field, Modal, PageHeader, Spinner, Switch } from '../../components/ui'

const DURATIONS = [15, 20, 30, 40, 45, 60, 75, 90, 120, 150, 180, 240]

function ServiceForm({ initial, onClose, onSaved }: { initial: Service | null; onClose: () => void; onSaved: () => void }) {
  const { est } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [price, setPrice] = useState(initial ? centsToInput(initial.priceCents) : '')
  const [dur, setDur] = useState(initial?.durationMinutes ?? 30)
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl)
  const [active, setActive] = useState(initial?.active ?? true)
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    const cents = parseMoney(price)
    if (name.trim().length < 2) er.name = 'Informe o nome do serviço.'
    if (Number.isNaN(cents)) er.price = 'Informe um preço válido. Ex.: 40,00'
    setErr(er)
    if (Object.keys(er).length) return
    const body: ServiceInput = { name: name.trim(), description: description.trim() || undefined, priceCents: cents, durationMinutes: dur, imageUrl, active }
    setBusy(true)
    try {
      if (initial) await api.put(`/api/admin/services/${initial.id}`, body); else await api.post('/api/admin/services', body)
      toast.ok(initial ? 'Serviço atualizado.' : 'Serviço criado.'); onSaved()
    } catch (x) {
      if (x instanceof ApiError && x.fields) setErr(x.fields); else toast.err(errMsg(x))
    } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={initial ? 'Editar serviço' : 'Novo serviço'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" form="service-form" loading={busy}>Salvar</Button></>}>
      <form id="service-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nome" error={err.name}>{(id) => <input id={id} className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Corte masculino" />}</Field>
        <Field label="Descrição" error={err.description}>{(id) => <textarea id={id} rows={2} className="input resize-none" value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Preço (R$)" error={err.price ?? err.priceCents}>{(id) => <input id={id} inputMode="decimal" className="input" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, '').replace(/^(\d*,\d{0,2}).*/, '$1'))} placeholder="40,00" />}</Field>
          <Field label="Duração">{(id) => <select id={id} className="input" value={dur} onChange={(e) => setDur(Number(e.target.value))}>{(DURATIONS.includes(dur) ? DURATIONS : [...DURATIONS, dur].sort((a, b) => a - b)).map((d) => <option key={d} value={d}>{duration(d)}</option>)}</select>}</Field>
        </div>
        <ImageField label="Imagem" value={imageUrl} onChange={setImageUrl} establishmentId={est!.id} folder="services" />
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-ink-850/60 p-3"><span className="text-sm text-slate-200">Serviço ativo (aparece na página pública)</span><Switch checked={active} onChange={setActive} label="Ativo" /></div>
      </form>
    </Modal>
  )
}

export default function ServicesPage() {
  const toast = useToast()
  const { data, error, loading, reload, setData } = useQuery(() => api.get<Service[]>('/api/admin/services'), [])
  const [editing, setEditing] = useState<Service | null | 'new'>(null)
  const [deleting, setDeleting] = useState<Service | null>(null)
  const [delBusy, setDelBusy] = useState(false)

  async function toggle(s: Service, active: boolean) {
    setData((d) => d && d.map((x) => (x.id === s.id ? { ...x, active } : x)))   // otimista
    try { await api.patch(`/api/admin/services/${s.id}/active`, { active }) }
    catch (x) { toast.err(errMsg(x)); void reload() }
  }
  async function remove() {
    if (!deleting) return
    setDelBusy(true)
    try { await api.del(`/api/admin/services/${deleting.id}`); toast.ok('Serviço excluído.'); setDeleting(null); void reload() }
    catch (x) { toast.err(errMsg(x)); setDeleting(null) }
    finally { setDelBusy(false) }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="Serviços" subtitle="Cadastre e gerencie os serviços do seu negócio." action={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Novo serviço</Button>} />
      {loading && !data ? <Spinner /> : error && !data ? <ErrorBox message={error} onRetry={reload} /> : data && data.length === 0 ? (
        <Empty title="Nenhum serviço cadastrado" text="Cadastre seu primeiro serviço para que os clientes possam agendar." icon={<Scissors className="h-6 w-6" />} action={<Button onClick={() => setEditing('new')}>Criar serviço</Button>} />
      ) : (
        <ul className="space-y-3">
          {data?.map((s) => (
            <li key={s.id} className="card flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
              <Avatar src={s.imageUrl} name={s.name} size={52} />
              <div className="min-w-0 flex-1">
                <p className={`truncate font-medium ${s.active ? 'text-white' : 'text-slate-400'}`}>{s.name}</p>
                <p className="text-sm text-slate-400">{brl(s.priceCents)} • {duration(s.durationMinutes)}</p>
              </div>
              <Switch checked={s.active} onChange={(v) => void toggle(s, v)} label={`${s.name} ativo`} />
              <button onClick={() => setEditing(s)} aria-label={`Editar ${s.name}`} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><Pencil className="h-4 w-4" /></button>
              <button onClick={() => setDeleting(s)} aria-label={`Excluir ${s.name}`} className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {editing && <ServiceForm initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void reload() }} />}
      <ConfirmDialog open={!!deleting} title="Excluir serviço" loading={delBusy} message={`Tem certeza que deseja excluir "${deleting?.name}"? Se houver agendamentos vinculados, será preciso apenas desativá-lo.`} onConfirm={() => void remove()} onClose={() => setDeleting(null)} />
    </div>
  )
}
