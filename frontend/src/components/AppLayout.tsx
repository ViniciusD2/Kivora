import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, ChevronDown, ExternalLink, Home, LogOut, Menu, Scissors, Settings, UserRound, Users, X } from 'lucide-react'
import { useAuth } from './AuthContext'
import { Avatar, Logo, cx } from './ui'

const NAV = [
  { to: '/app', label: 'Início', icon: Home, end: true },
  { to: '/app/servicos', label: 'Serviços', icon: Scissors },
  { to: '/app/profissionais', label: 'Profissionais', icon: UserRound },
  { to: '/app/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/app/clientes', label: 'Clientes', icon: Users },
  { to: '/app/configuracoes', label: 'Configurações', icon: Settings },
]

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="space-y-1" aria-label="Principal">
      {NAV.map(({ to, label, icon: I, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate}
          className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition',
            isActive ? 'bg-brand-500/15 text-white ring-1 ring-brand-500/40' : 'text-slate-400 hover:bg-white/5 hover:text-white')}>
          <I className="h-[18px] w-[18px]" />{label}
        </NavLink>
      ))}
    </nav>
  )
}

export default function AppLayout() {
  const { est, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])

  const [menu, setMenu] = useState(false)
  useEffect(() => setMenu(false), [loc.pathname])
  const user = (
    <div className="relative">
      <button onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}
        className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-3 transition hover:bg-white/10">
        <Avatar src={est?.logoUrl} name={est?.name ?? 'K'} size={30} />
        <span className="hidden max-w-[160px] truncate text-sm font-medium text-white sm:block">{est?.name}</span>
        <ChevronDown className={cx('h-4 w-4 text-slate-400 transition', menu && 'rotate-180')} />
      </button>
      {menu && (<>
        <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
        <div role="menu" className="card absolute right-0 z-50 mt-2 w-56 animate-pop bg-ink-800 p-1.5 shadow-2xl">
          <Link role="menuitem" to="/app/configuracoes" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-white/10"><Settings className="h-4 w-4" />Configurações</Link>
          <a role="menuitem" href={`/agendar/${est?.slug}`} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-white/10"><ExternalLink className="h-4 w-4" />Ver página pública</a>
          <button role="menuitem" onClick={() => void signOut()} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-300 hover:bg-white/10"><LogOut className="h-4 w-4" />Sair</button>
        </div>
      </>)}
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      {/* Menu lateral (desktop) */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-white/10 bg-ink-900/70 p-4 backdrop-blur lg:flex">
        <div className="px-2 pb-6 pt-2"><Logo /></div>
        <Nav />
        <button onClick={() => void signOut()} className="mt-auto flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm text-slate-400 hover:bg-white/5 hover:text-white">
          <LogOut className="h-[18px] w-[18px]" />Sair
        </button>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-ink-900/80 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <button onClick={() => setOpen(true)} aria-label="Abrir menu" className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><Menu className="h-5 w-5" /></button>
            <Logo size="sm" />
          </div>
          <div className="hidden lg:block" />
          {user}
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8"><Outlet /></main>
      </div>

      {/* Gaveta (celular/tablet) */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 animate-fade-up flex-col bg-ink-850 p-4 shadow-2xl">
            <div className="mb-6 flex items-center justify-between px-2 pt-2"><Logo /><button onClick={() => setOpen(false)} aria-label="Fechar menu" className="rounded-lg p-2 text-slate-400 hover:bg-white/10"><X className="h-5 w-5" /></button></div>
            <Nav onNavigate={() => setOpen(false)} />
            <button onClick={() => void signOut()} className="mt-auto flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm text-slate-400 hover:bg-white/5 hover:text-white"><LogOut className="h-[18px] w-[18px]" />Sair</button>
          </div>
        </div>
      )}
    </div>
  )
}
