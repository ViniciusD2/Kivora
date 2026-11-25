import { ReactNode, createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase, setRemember } from '../lib/supabase'
import { api, errMsg, setEstablishmentId } from '../lib/api'
import type { Establishment, Me } from '../lib/types'
import { Button, ErrorBox, FullScreenSpinner } from './ui'

interface AuthState {
  loading: boolean
  session: Session | null
  me: Me | null
  est: Establishment | null
  profileError: string | null
  refresh: () => Promise<void>
  signIn: (email: string, password: string, remember: boolean) => Promise<string | null>
  signUp: (name: string, email: string, password: string) => Promise<{ error?: string; needsConfirmation?: boolean }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<string | null>
  updatePassword: (password: string) => Promise<string | null>
}
const Ctx = createContext<AuthState>(null as unknown as AuthState)
export const useAuth = () => useContext(Ctx)

const traduz = (m: string) => {
  const s = m.toLowerCase()
  if (s.includes('invalid login')) return 'E-mail ou senha incorretos.'
  if (s.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.'
  if (s.includes('already registered')) return 'Este e-mail já possui cadastro. Tente entrar.'
  if (s.includes('password should be')) return 'A senha é muito fraca. Use ao menos 8 caracteres.'
  if (s.includes('rate limit')) return 'Muitas tentativas. Aguarde alguns minutos.'
  if (s.includes('network') || s.includes('fetch')) return 'Não foi possível conectar. Verifique sua internet.'
  return m
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<Session | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [est, setEst] = useState<Establishment | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)

  const loadProfile = useCallback(async (s: Session | null) => {
    setProfileError(null)
    if (!s) { setMe(null); setEst(null); setEstablishmentId(null); return }
    try {
      const m = await api.get<Me>('/api/me')
      setMe(m)
      const saved = localStorage.getItem('kivora:est')
      const chosen = m.establishments.find((e) => e.id === saved) ?? m.establishments[0]
      if (chosen) {
        setEstablishmentId(chosen.id); localStorage.setItem('kivora:est', chosen.id)
        setEst(await api.get<Establishment>('/api/admin/establishment'))
      } else { setEstablishmentId(null); setEst(null) }
    } catch (e) { setMe(null); setEst(null); setProfileError(errMsg(e)) }
  }, [])

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return
      setSession(data.session); await loadProfile(data.session); if (alive) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') void loadProfile(s)
    })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [loadProfile])

  const value: AuthState = {
    loading, session, me, est, profileError,
    refresh: async () => { const { data } = await supabase.auth.getSession(); await loadProfile(data.session) },
    signIn: async (email, password, remember) => {
      setRemember(remember)
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return error ? traduz(error.message) : null
    },
    signUp: async (name, email, password) => {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin + '/login' } })
      if (error) return { error: traduz(error.message) }
      return { needsConfirmation: !data.session }
    },
    signOut: async () => { await supabase.auth.signOut(); localStorage.removeItem('kivora:est'); setMe(null); setEst(null) },
    resetPassword: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/redefinir-senha' })
      return error ? traduz(error.message) : null
    },
    updatePassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password })
      return error ? traduz(error.message) : null
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Protege páginas internas: exige login e, depois, um estabelecimento cadastrado. */
export function RequireAuth({ children, needEstablishment = true }: { children: ReactNode; needEstablishment?: boolean }) {
  const { loading, session, me, est, profileError, refresh, signOut } = useAuth()
  const loc = useLocation()
  if (loading) return <FullScreenSpinner />
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (profileError) return (
    <div className="mx-auto grid min-h-screen max-w-md place-items-center p-6">
      <div className="space-y-3">
        <ErrorBox message={profileError} onRetry={() => void refresh()} />
        <Button variant="ghost" full onClick={() => void signOut()}>Sair da conta</Button>
      </div>
    </div>
  )
  if (!me) return <FullScreenSpinner />
  if (needEstablishment && me.establishments.length === 0) return <Navigate to="/cadastro-do-negocio" replace />
  if (needEstablishment && !est) return <FullScreenSpinner />
  return <>{children}</>
}
