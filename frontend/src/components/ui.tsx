import { ButtonHTMLAttributes, ReactNode, forwardRef, useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, Inbox, Loader2, X } from 'lucide-react'
import { STATUS_LABEL, initials, maskPhone } from '../lib/format'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = { sm: 'h-7 w-7 text-sm', md: 'h-9 w-9 text-base', lg: 'h-12 w-12 text-xl' }[size]
  return (
    <span className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-white">
      <svg viewBox="0 0 64 64" className={s.split(' ').slice(0, 2).join(' ')} aria-hidden>
        <defs><linearGradient id="kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a78bfa" /><stop offset="1" stopColor="#6d28d9" /></linearGradient></defs>
        <path d="M18 10h10v18l16-18h13L38 31l20 23H45L28 34v20H18z" fill="url(#kg)" />
      </svg>
      <span className={s.split(' ')[2]}>Kivora</span>
    </span>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; loading?: boolean; icon?: ReactNode; full?: boolean
}
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = 'primary', loading, icon, full, className, children, disabled, ...rest }, ref) {
  const v = {
    primary: 'bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-glow hover:from-brand-400 hover:to-brand-500',
    secondary: 'border border-white/10 bg-white/5 text-slate-100 hover:bg-white/10',
    ghost: 'text-slate-300 hover:bg-white/5 hover:text-white',
    danger: 'bg-rose-600/90 text-white hover:bg-rose-500',
  }[variant]
  return (
    <button ref={ref} className={cx('btn', v, full && 'w-full', className)} disabled={disabled || loading} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  )
})

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-slate-300">{label}</label>
      {children(id)}
      {error ? <p className="flex items-center gap-1 text-xs text-rose-400" role="alert"><AlertCircle className="h-3 w-3" />{error}</p>
        : hint ? <p className="text-xs text-slate-400">{hint}</p> : null}
    </div>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cx('relative h-6 w-11 shrink-0 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50',
        checked ? 'bg-brand-600' : 'bg-white/15')}>
      <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

export function Modal({ open, onClose, title, children, wide, footer }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={cx('card relative flex max-h-[92vh] w-full animate-pop flex-col rounded-b-none bg-ink-800 shadow-2xl sm:rounded-2xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <button onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-col-reverse gap-2 border-t border-white/10 px-5 py-4 sm:flex-row sm:justify-end">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

export function PhoneInput({ id, value, onChange, ...rest }: { id?: string; value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string }) {
  return <input id={id} className="input" type="tel" inputMode="numeric" maxLength={15} placeholder="(91) 99999-0000" {...rest}
    value={maskPhone(value)} onChange={(e) => onChange(maskPhone(e.target.value))} />
}
export function DigitsInput({ id, value, onChange, max = 4, ...rest }: { id?: string; value: string; onChange: (v: string) => void; max?: number; placeholder?: string }) {
  return <input id={id} className="input" inputMode="numeric" pattern="[0-9]*" {...rest} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, max))} />
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Excluir', loading, onConfirm, onClose }: {
  open: boolean; title: string; message: string; confirmLabel?: string; loading?: boolean; onConfirm: () => void; onClose: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="danger" loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <p className="text-sm text-slate-300">{message}</p>
    </Modal>
  )
}

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400" role="status"><Loader2 className="h-4 w-4 animate-spin text-brand-400" />{label}</div>
}
export function FullScreenSpinner() { return <div className="grid min-h-screen place-items-center"><Spinner /></div> }

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center" role="alert">
      <AlertCircle className="h-8 w-8 text-rose-400" />
      <p className="text-sm text-slate-300">{message}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry}>Tentar novamente</Button>}
    </div>
  )
}

export function Empty({ title, text, action, icon }: { title: string; text?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-500/10 text-brand-400">{icon ?? <Inbox className="h-6 w-6" />}</div>
      <h3 className="font-semibold text-white">{title}</h3>
      {text && <p className="max-w-sm text-sm text-slate-400">{text}</p>}
      {action}
    </div>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const c: Record<string, string> = {
    confirmed: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    pending: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
    completed: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
    cancelled: 'bg-rose-500/15 text-rose-300 ring-rose-500/30',
    no_show: 'bg-slate-500/20 text-slate-300 ring-slate-500/30',
  }
  return <span className={cx('inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1', c[status] ?? c.no_show)}>{STATUS_LABEL[status] ?? status}</span>
}

export function Avatar({ src, name, size = 44 }: { src?: string; name: string; size?: number }) {
  const style = { width: size, height: size }
  return src
    ? <img src={src} alt={name} style={style} className="shrink-0 rounded-full object-cover ring-1 ring-white/10" loading="lazy" />
    : <span style={style} className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500/40 to-ink-600 text-xs font-semibold text-white ring-1 ring-white/10">{initials(name)}</span>
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-xl font-semibold text-white sm:text-2xl">{title}</h1>{subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}</div>
      {action}
    </div>
  )
}
