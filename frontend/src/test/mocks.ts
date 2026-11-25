import { vi } from 'vitest'

// Supabase falso: sem sessão, nenhum acesso à rede.
vi.mock('../lib/supabase', () => ({
  supabaseConfigured: true,
  setRemember: () => {},
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithPassword: async () => ({ error: { message: 'Invalid login credentials' } }),
      signUp: async () => ({ data: { session: null }, error: null }),
      signOut: async () => ({}),
      resetPasswordForEmail: async () => ({ error: null }),
    },
  },
}))

export type Call = { method: string; url: string; body?: any }
export function mockFetch(routes: (c: Call) => { status?: number; json?: unknown } | undefined) {
  const calls: Call[] = []
  globalThis.fetch = vi.fn(async (input: any, init: any = {}) => {
    const call: Call = { method: init.method ?? 'GET', url: String(input), body: init.body ? JSON.parse(init.body) : undefined }
    calls.push(call)
    const r = routes(call) ?? { status: 404, json: { code: 'NOT_FOUND', message: 'não mockado' } }
    const status = r.status ?? 200
    return { ok: status < 400, status, json: async () => r.json } as Response
  }) as any
  return calls
}
