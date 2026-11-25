import { DependencyList, useCallback, useEffect, useRef, useState } from 'react'
import { errMsg } from '../lib/api'

/** Busca de dados com loading/erro/recarregar e proteção contra respostas fora de ordem. */
export function useQuery<T>(fn: () => Promise<T>, deps: DependencyList, enabled = true) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(enabled)
  const seq = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps)

  const load = useCallback(async () => {
    const id = ++seq.current
    setLoading(true); setError(null)
    try { const r = await run(); if (id === seq.current) setData(r) }
    catch (e) { if (id === seq.current) setError(errMsg(e)) }
    finally { if (id === seq.current) setLoading(false) }
  }, [run])

  useEffect(() => { if (enabled) void load(); else setLoading(false) }, [load, enabled])
  return { data, error, loading, reload: load, setData }
}
