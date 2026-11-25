import { FormEvent, useEffect, useState } from 'react'
import { Pencil, Phone, Plus, Search, Users } from 'lucide-react'
import { ApiError, api, errMsg } from '../../lib/api'
import { brl, formatPhone, isValidPhone, titleCase } from '../../lib/format'
import { fmtDateTime, dayOf, fmtDayShort } from '../../lib/dates'
import type { Customer, CustomerDetail, CustomerInput } from '../../lib/types'
import { useAuth } from '../../components/AuthContext'
import { useToast } from '../../components/Toast'
import { useQuery } from '../../hooks/useQuery'
import { Avatar, Button, Empty, ErrorBox, Field, Modal, PageHeader, PhoneInput, Spinner, StatusBadge } from '../../components/ui'

function CustomerForm({ initial, onClose, onSaved }: { initial: Customer | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [f, setF] = useState<CustomerInput>({ fullName: initial?.fullName ?? '', phone: initial?.phone ?? '', email: initial?.email ?? '', notes: initial?.notes ?? '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.fullName.trim().length < 2) er.fullName = 'Informe o nome completo.'
    if (!isValidPhone(f.phone)) er.phone = 'Informe um telefone válido com DDD.'
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) er.email = 'E-mail inválido.'
    setErr(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      const body = { fullName: titleCase(f.fullName), phone: f.phone, email: f.email?.trim() || undefined, notes: f.notes?.trim() || undefined }
      if (initial) await api.put(`/api/admin/customers/${initial.id}`, body); else await api.post('/api/admin/customers', body)
      toast.ok(initial ? 'Cliente atualizado.' : 'Cliente cadastrado.'); onSaved()
    } catch (x) { if (x instanceof ApiError && x.code === 'CUSTOMER_EXISTS') setErr({ phone: x.message }); else toast.err(errMsg(x)) }
    finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={initial ? 'Editar cliente' : 'Novo cliente'} footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" form="cust-form" loading={busy}>Salvar</Button></>}>
      <form id="cust-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nome completo" error={err.fullName}>{(id) => <input id={id} className="input" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Telefone" error={err.phone}>{(id) => <PhoneInput id={id} value={f.phone} onChange={(v) => setF({ ...f, phone: v })} />}</Field>
          <Field label="E-mail" error={err.email}>{(id) => <input id={id} type="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
        </div>
        <Field label="Observações">{(id) => <textarea id={id} rows={3} className="input resize-none" maxLength={1000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Preferências, alergias, etc." />}</Field>
      </form>
    </Modal>
  )
}

function CustomerDetailModal({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit: (c: Customer) => void }) {
  const { est } = useAuth()
  const { data, error, loading, reload } = useQuery(() => api.get<CustomerDetail>(`/api/admin/customers/${id}`), [id])
  const tz = est!.timezone
  return (
    <Modal open wide onClose={onClose} title="Detalhes do cliente" footer={data ? <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(data.customer)}>Editar</Button> : undefined}>
      {loading ? <Spinner /> : error || !data ? <ErrorBox message={error ?? 'Erro'} onRetry={reload} /> : (
        <div className="space-y-5">
          <div className="flex items-center gap-3"><Avatar name={data.customer.fullName} size={52} />
            <div><p className="font-semibold text-white">{titleCase(data.customer.fullName)}</p><p className="text-sm text-slate-400">{formatPhone(data.customer.phone)}{data.customer.email ? ` • ${data.customer.email}` : ''}</p></div></div>
          {data.customer.notes && <p className="rounded-xl border border-white/10 bg-ink-850/60 p-3 text-sm text-slate-300">{data.customer.notes}</p>}
          <div className="grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-ink-850/60 p-3"><p className="text-xs text-slate-400">Agendamentos</p><p className="text-lg font-semibold text-white">{data.customer.appointmentCount}</p></div>
            <div className="rounded-xl bg-ink-850/60 p-3"><p className="text-xs text-slate-400">Último atendimento</p><p className="text-lg font-semibold text-white">{data.customer.lastAppointmentAt ? fmtDayShort(dayOf(data.customer.lastAppointmentAt, tz)) : '—'}</p></div></div>
          <div><h3 className="mb-2 text-sm font-semibold text-white">Histórico</h3>
            {data.history.length === 0 ? <p className="text-sm text-slate-400">Nenhum agendamento ainda.</p> : (
              <ul className="space-y-2">{data.history.map((h) => (
                <li key={h.appointmentId} className="flex items-center gap-3 rounded-xl border border-white/5 bg-ink-850/60 p-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{h.serviceName}</p><p className="truncate text-xs text-slate-400">{fmtDateTime(h.startsAt, tz)} • {h.professionalName}</p></div>
                  <span className="text-xs text-slate-300">{brl(h.priceCents)}</span><StatusBadge status={h.status} />
                </li>))}</ul>)}
          </div>
        </div>
      )}
    </Modal>
  )
}

export default function CustomersPage() {
  const { est } = useAuth()
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  const [editing, setEditing] = useState<Customer | null | 'new'>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 300); return () => clearTimeout(t) }, [q])
  const { data, error, loading, reload } = useQuery(() => api.get<Customer[]>(`/api/admin/customers${dq ? `?q=${encodeURIComponent(dq)}` : ''}`), [dq])
  const tz = est!.timezone

  return (
    <div className="animate-fade-up">
      <PageHeader title="Clientes" subtitle="Consulte e gerencie quem atende no seu negócio." action={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Novo cliente</Button>} />
      <div className="relative mb-4"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-10" placeholder="Buscar por nome, telefone ou e-mail" aria-label="Buscar clientes" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {loading && !data ? <Spinner /> : error && !data ? <ErrorBox message={error} onRetry={reload} /> : data && data.length === 0 ? (
        dq ? <Empty title="Nenhum cliente encontrado" text="Tente buscar por outro nome ou telefone." icon={<Search className="h-6 w-6" />} />
           : <Empty title="Nenhum cliente ainda" text="Os clientes aparecem aqui automaticamente quando agendam online, ou você pode cadastrá-los." icon={<Users className="h-6 w-6" />} action={<Button onClick={() => setEditing('new')}>Cadastrar cliente</Button>} />
      ) : (
        <ul className="space-y-2.5">{data?.map((c) => (
          <li key={c.id}><button onClick={() => setViewing(c.id)} className="card flex w-full items-center gap-3 p-3 text-left transition hover:border-brand-500/40 sm:p-4">
            <Avatar name={c.fullName} />
            <div className="min-w-0 flex-1"><p className="truncate font-medium text-white">{titleCase(c.fullName)}</p><p className="flex items-center gap-1 truncate text-sm text-slate-400"><Phone className="h-3 w-3" />{formatPhone(c.phone)}</p></div>
            <div className="hidden text-right text-xs text-slate-400 sm:block"><p>{c.appointmentCount} agendamento{c.appointmentCount === 1 ? '' : 's'}</p><p>Último: {c.lastAppointmentAt ? fmtDayShort(dayOf(c.lastAppointmentAt, tz)) : '—'}</p></div>
          </button></li>))}</ul>
      )}
      {editing && <CustomerForm initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setViewing(null); void reload() }} />}
      {viewing && !editing && <CustomerDetailModal id={viewing} onClose={() => setViewing(null)} onEdit={(c) => setEditing(c)} />}
    </div>
  )
}
