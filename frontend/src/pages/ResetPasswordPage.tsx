import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../components/AuthContext'
import { Button, Field, Logo } from '../components/ui'

/** Destino do link de recuperação enviado por e-mail: o Supabase cria uma sessão temporária ao abrir o link. */
export default function ResetPasswordPage() {
  const { updatePassword } = useAuth()
  const nav = useNavigate()
  const [ready, setReady] = useState(false)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)))
    const { data } = supabase.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY' || s) setReady(true) })
    return () => data.subscription.unsubscribe()
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pw.length < 8) return setErr('A senha deve ter ao menos 8 caracteres.')
    if (pw !== pw2) return setErr('As senhas não coincidem.')
    setBusy(true)
    const m = await updatePassword(pw)
    setBusy(false)
    if (m) return setErr(m)
    setDone(true)
    setTimeout(() => nav('/app', { replace: true }), 1500)
  }

  return (
    <main className="grid min-h-screen place-items-center p-5">
      <div className="card w-full max-w-sm animate-fade-up space-y-5 p-7">
        <div className="flex justify-center"><Logo /></div>
        <h1 className="text-center text-xl font-semibold text-white">Definir nova senha</h1>
        {done ? <p className="text-center text-sm text-emerald-300" role="status">Senha atualizada! Entrando…</p>
          : !ready ? <p className="text-center text-sm text-slate-400">Link inválido ou expirado. <Link to="/login" className="text-brand-400 hover:underline">Solicite um novo</Link>.</p>
          : (
            <form onSubmit={submit} className="space-y-4" noValidate>
              {err && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200" role="alert">{err}</p>}
              <Field label="Nova senha" hint="Mínimo de 8 caracteres.">{(id) => <input id={id} type="password" className="input" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
              <Field label="Confirmar nova senha">{(id) => <input id={id} type="password" className="input" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />}</Field>
              <Button type="submit" full loading={busy}>Salvar senha</Button>
            </form>
          )}
      </div>
    </main>
  )
}
