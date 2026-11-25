import { supabase } from './supabase'

const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  code: string
  fields?: Record<string, string>
  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

let establishmentId: string | null = null
export function setEstablishmentId(id: string | null) { establishmentId = id }

async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const { data } = await supabase.auth.getSession()
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`
    if (establishmentId) headers['X-Establishment-Id'] = establishmentId
  }
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.')
  }
  if (res.status === 204) return undefined as T
  let json: any = null
  try { json = await res.json() } catch { /* corpo vazio ou não-JSON */ }
  if (!res.ok) {
    throw new ApiError(res.status, json?.code ?? 'ERROR', json?.message ?? 'Algo deu errado. Tente novamente.', json?.fields)
  }
  return json as T
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
  put: <T>(p: string, b: unknown) => request<T>('PUT', p, b),
  patch: <T>(p: string, b: unknown) => request<T>('PATCH', p, b),
  del: <T = void>(p: string) => request<T>('DELETE', p),
}

/** Rotas públicas: nunca enviam o token. */
export const publicApi = {
  get: <T>(p: string) => request<T>('GET', p, undefined, false),
  post: <T>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}, false),
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Algo deu errado.')
