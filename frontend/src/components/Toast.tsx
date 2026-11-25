import { ReactNode, createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'

type T = { id: number; kind: 'ok' | 'err'; text: string }
const Ctx = createContext<{ ok: (m: string) => void; err: (m: string) => void }>({ ok: () => {}, err: () => {} })
export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([])
  const push = useCallback((kind: T['kind'], text: string) => {
    const id = Date.now() + Math.random()
    setItems((l) => [...l, { id, kind, text }])
    setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), kind === 'err' ? 6000 : 3500)
  }, [])
  return (
    <Ctx.Provider value={{ ok: (m) => push('ok', m), err: (m) => push('err', m) }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="card pointer-events-auto flex max-w-md animate-fade-up items-center gap-2.5 bg-ink-700 px-4 py-3 text-sm text-white shadow-2xl">
            {t.kind === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="h-4 w-4 shrink-0 text-rose-400" />}
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
