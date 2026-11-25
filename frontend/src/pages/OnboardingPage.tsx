import { FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, XCircle } from 'lucide-react'
import { api, errMsg } from '../lib/api'
import { CATEGORIES, slugify } from '../lib/format'
import type { Establishment, EstablishmentInput } from '../lib/types'
import { useAuth } from '../components/AuthContext'
import { ImageField } from '../components/ImageField'
import { Button, Field, Logo, PhoneInput } from '../components/ui'

/** Tela "Cadastro do negócio": cria o estabelecimento; em seguida oferece logotipo e capa (opcional). */
export default function OnboardingPage() {
  const { refresh, signOut } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState<EstablishmentInput>({ name: '', category: CATEGORIES[0], description: '', address: '', phone: '', email: '' })
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [slugOk, setSlugOk] = useState<boolean | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formErr, setFormErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<Establishment | null>(null)
  const set = <K extends keyof EstablishmentInput>(k: K, v: EstablishmentInput[K]) => setF((p) => ({ ...p, [k]: v }))

  useEffect(() => { if (!slugTouched) setSlug(slugify(f.name)) }, [f.name, slugTouched])
  useEffect(() => {
    if (slug.length < 3) { setSlugOk(null); return }
    setSlugOk(null)
    const t = setTimeout(() => {
      api.get<{ available: boolean }>(`/api/establishments/slug-available?slug=${encodeURIComponent(slug)}`).then((r) => setSlugOk(r.available)).catch(() => setSlugOk(null))
    }, 400)
    return () => clearTimeout(t)
  }, [slug])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.name = 'Informe o nome do negócio.'
    if (slug.length < 3) er.slug = 'O endereço público precisa de ao menos 3 caracteres.'
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) er.email = 'E-mail inválido.'
    setErrors(er); setFormErr(null)
    if (Object.keys(er).length) return
    setBusy(true)
    try { setCreated(await api.post<Establishment>('/api/establishments', { ...f, slug })) }
    catch (x) { setFormErr(errMsg(x)) }
    finally { setBusy(false) }
  }

  async function saveImages(patch: Partial<EstablishmentInput>) {
    if (!created) return
    const next = { ...created, ...patch } as Establishment
    setCreated(next)
    try {
      await api.put('/api/admin/establishment', { name: next.name, category: next.category, description: next.description, address: next.address, phone: next.phone, email: next.email, logoUrl: next.logoUrl, coverUrl: next.coverUrl })
    } catch (x) { setFormErr(errMsg(x)) }
  }

  async function finish() { await refresh(); nav('/app', { replace: true }) }

  return (
    <main className="mx-auto min-h-screen max-w-xl px-5 py-10">
      <div className="mb-8 flex items-center justify-between"><Logo /><button onClick={() => void signOut()} className="text-xs text-slate-400 hover:text-white">Sair</button></div>
      <div className="card animate-fade-up p-6 sm:p-8">
        {!created ? (
          <>
            <h1 className="text-xl font-semibold text-white">Dados do negócio</h1>
            <p className="mb-6 mt-1 text-sm text-slate-400">Complete as informações para começar.</p>
            <form onSubmit={submit} className="space-y-4" noValidate>
              {formErr && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200" role="alert">{formErr}</p>}
              <Field label="Nome do negócio" error={errors.name}>{(id) => <input id={id} className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Studio Beleza & Estilo" />}</Field>
              <Field label="Categoria">{(id) => <select id={id} className="input" value={f.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field>
              <Field label="Descrição">{(id) => <textarea id={id} rows={3} maxLength={600} className="input resize-none" value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Cabelos, cuidados e bem-estar para você." />}</Field>
              <Field label="Endereço">{(id) => <input id={id} className="input" value={f.address} onChange={(e) => set('address', e.target.value)} placeholder="Rua, número - Bairro" />}</Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Telefone">{(id) => <PhoneInput id={id} value={f.phone ?? ''} onChange={(v) => set('phone', v)} />}</Field>
                <Field label="E-mail do negócio" error={errors.email}>{(id) => <input id={id} type="email" className="input" value={f.email} onChange={(e) => set('email', e.target.value)} />}</Field>
              </div>
              <Field label="Endereço público de agendamento" error={errors.slug} hint="Este é o link que você compartilha com seus clientes. Não poderá ser alterado depois.">
                {(id) => (
                  <>
                    <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-ink-850 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30">
                      <span className="hidden shrink-0 pl-3.5 text-sm text-slate-400 sm:block">{window.location.host}/agendar/</span>
                      <input id={id} className="w-full bg-transparent px-3 py-2.5 text-sm text-slate-100 outline-none" value={slug} onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)) }} />
                      {slugOk === true && <CheckCircle2 className="mr-3 h-4 w-4 shrink-0 text-emerald-400" aria-label="Disponível" />}
                      {slugOk === false && <XCircle className="mr-3 h-4 w-4 shrink-0 text-rose-400" aria-label="Indisponível" />}
                    </div>
                    {slugOk === false && <p className="mt-1.5 text-xs text-rose-400">Este endereço já está em uso.</p>}
                  </>
                )}
              </Field>
              <Button type="submit" full loading={busy} disabled={slugOk === false}>Salvar</Button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-white">Negócio criado! 🎉</h1>
            <p className="mb-6 mt-1 text-sm text-slate-400">Quer adicionar o logotipo e a imagem de capa agora? Você pode fazer isso depois em Configurações.</p>
            {formErr && <p className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200" role="alert">{formErr}</p>}
            <div className="space-y-5">
              <ImageField label="Logotipo" round value={created.logoUrl} establishmentId={created.id} folder="logo" onChange={(u) => void saveImages({ logoUrl: u })} />
              <ImageField label="Imagem de capa" wide value={created.coverUrl} establishmentId={created.id} folder="cover" onChange={(u) => void saveImages({ coverUrl: u })} />
            </div>
            <Button full className="mt-8" onClick={() => void finish()}>Ir para o painel</Button>
          </>
        )}
      </div>
    </main>
  )
}
