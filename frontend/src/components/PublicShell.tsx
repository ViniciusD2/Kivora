import { ReactNode } from 'react'
import { Logo } from './ui'

export function PublicShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4"><Logo size="sm" /></header>
      <main className={`mx-auto px-4 pb-16 ${wide ? 'max-w-4xl' : 'max-w-xl'}`}>{children}</main>
      <footer className="pb-8 text-center text-xs text-slate-600">Agendamento online por Kivora</footer>
    </div>
  )
}
