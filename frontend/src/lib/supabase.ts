import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && key)

/**
 * "Manter conectado": o Supabase guarda a sessão num storage. Escolhemos localStorage (persistente)
 * ou sessionStorage (some ao fechar a aba) conforme a preferência marcada no login.
 */
const REMEMBER_KEY = 'kivora:remember'
export const setRemember = (v: boolean) => localStorage.setItem(REMEMBER_KEY, v ? '1' : '0')
const pick = () => (localStorage.getItem(REMEMBER_KEY) === '0' ? sessionStorage : localStorage)
const storage = {
  getItem: (k: string) => localStorage.getItem(k) ?? sessionStorage.getItem(k),
  setItem: (k: string, v: string) => { pick().setItem(k, v) },
  removeItem: (k: string) => { localStorage.removeItem(k); sessionStorage.removeItem(k) },
}

// URL/chave vazias não quebram a tela; a app mostra um aviso claro de configuração.
export const supabase = createClient(url ?? 'http://invalid.local', key ?? 'invalid', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage },
})
