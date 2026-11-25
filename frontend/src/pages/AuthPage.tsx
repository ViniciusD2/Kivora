import { FormEvent, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { CalendarCheck, CalendarRange, Eye, EyeOff, Link2, Users } from 'lucide-react'
import { useAuth } from '../components/AuthContext'
import { Button, Field, FullScreenSpinner, Logo } from '../components/ui'
import { supabaseConfigured } from '../lib/supabase'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
type Mode = 'login' | 'signup' | 'forgot'

const FEATURES = [
  { icon: CalendarCheck, text: 'Agendamentos online' },
  { icon: Users, text: 'Gestão de clientes' },
  { icon: CalendarRange, text: 'Agenda integrada' },
  { icon: Link2, text: 'Link público de agendamento' },
]

export default function AuthPage({ initial = 'login' }: { initial?: Mode }) {
  const { loading, session, me, signIn, signUp, resetPassword } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [mode, setMode] = useState<Mode>(initial)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [remember, setRemember] = useState(true)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  if (loading) return <FullScreenSpinner />
  if (session && me) {
    const from = (loc.state as { from?: string } | null)?.from
    return <Navigate to={me.establishments.length ? (from ?? '/app') : '/cadastro-do-negocio'} replace />
  }

  function switchTo(m: Mode) { setMode(m); setErr({}); setMsg(null) }

  function validate() {
    const e: Record<string, string> = {}
    if (mode === 'signup' && name.trim().length < 2) e.name = 'Informe seu nome.'
    if (!EMAIL.test(email.trim())) e.email = 'Informe um e-mail válido.'
    if (mode !== 'forgot') {
      if (password.length < (mode === 'signup' ? 8 : 1)) e.password = mode === 'signup' ? 'A senha deve ter ao menos 8 caracteres.' : 'Informe sua senha.'
      if (mode === 'signup' && confirm !== password) e.confirm = 'As senhas não coincidem.'
    }
    setErr(e)
    return Object.keys(e).length === 0
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    setMsg(null)
    if (!validate()) return
    setBusy(true)
    try {
      if (mode === 'login') {
        const e = await signIn(email.trim(), password, remember)
        if (e) setMsg({ kind: 'err', text: e })
        else nav('/app', { replace: true })
      } else if (mode === 'signup') {
        const r = await signUp(name.trim(), email.trim(), password)
        if (r.error) setMsg({ kind: 'err', text: r.error })
        else if (r.needsConfirmation) { setMsg({ kind: 'ok', text: 'Conta criada! Enviamos um link de confirmação para o seu e-mail.' }); setMode('login') }
      } else {
        const e = await resetPassword(email.trim())
        setMsg(e ? { kind: 'err', text: e } : { kind: 'ok', text: 'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.' })
      }
    } finally { setBusy(false) }
  }

  const title = { login: 'Bem-vindo de volta!', signup: 'Crie sua conta', forgot: 'Recuperar senha' }[mode]
  const sub = { login: 'Acesse sua conta para continuar.', signup: 'Comece a organizar seus agendamentos.', forgot: 'Enviaremos um link para o seu e-mail.' }[mode]

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 flex flex-col items-center text-center"><Logo size="lg" /></div>
          <h1 className="text-center text-2xl font-semibold text-white">{title}</h1>
          <p className="mb-6 mt-1 text-center text-sm text-slate-400">{sub}</p>

          {!supabaseConfigured && (
            <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200" role="alert">
              Configuração ausente: defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.local.
            </p>
          )}
          {msg && (
            <p role={msg.kind === 'err' ? 'alert' : 'status'} className={`mb-4 rounded-xl border p-3 text-sm ${msg.kind === 'err' ? 'border-rose-500/30 bg-rose-500/10 text-rose-200' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'}`}>{msg.text}</p>
          )}

          <form onSubmit={submit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <Field label="Nome" error={err.name}>{(id) => <input id={id} className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" />}</Field>
            )}
            <Field label="E-mail" error={err.email}>{(id) => <input id={id} type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" />}</Field>
            {mode !== 'forgot' && (
              <Field label="Senha" error={err.password} hint={mode === 'signup' ? 'Mínimo de 8 caracteres.' : undefined}>
                {(id) => (
                  <div className="relative">
                    <input id={id} type={show ? 'text' : 'password'} className="input pr-10" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Digite sua senha" />
                    <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                )}
              </Field>
            )}
            {mode === 'signup' && (
              <Field label="Confirmar senha" error={err.confirm}>{(id) => <input id={id} type={show ? 'text' : 'password'} className="input" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}</Field>
            )}
            {mode === 'login' && (
              <div className="flex items-center justify-between text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-white/20 bg-ink-850 accent-violet-600" />Lembrar de mim
                </label>
                <button type="button" onClick={() => switchTo('forgot')} className="font-medium text-brand-400 hover:text-brand-300">Esqueceu sua senha?</button>
              </div>
            )}
            <Button type="submit" full loading={busy}>{mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}</Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-400">
            {mode === 'login' ? <>Não tem uma conta? <button onClick={() => switchTo('signup')} className="font-medium text-brand-400 underline-offset-2 hover:underline">Cadastre-se</button></>
              : <>Já tem conta? <button onClick={() => switchTo('login')} className="font-medium text-brand-400 underline-offset-2 hover:underline">Entrar</button></>}
          </p>
          <p className="mt-8 text-center text-[11px] text-slate-600"><Link to="/" className="hover:text-slate-400">kivora</Link></p>
        </div>
      </section>

      <aside className="relative hidden overflow-hidden border-l border-white/10 lg:block" aria-hidden>
        <div className="absolute inset-0 bg-gradient-to-br from-brand-700/60 via-ink-850 to-ink-950" />
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative flex h-full flex-col justify-end p-14">
          <h2 className="mb-6 text-2xl font-semibold leading-snug text-white">Mais organização<br />para o seu negócio.</h2>
          <ul className="space-y-3">
            {FEATURES.map(({ icon: I, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-brand-300"><I className="h-4 w-4" /></span>{text}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </main>
  )
}
