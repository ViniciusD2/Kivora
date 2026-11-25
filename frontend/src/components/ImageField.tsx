import { useRef, useState } from 'react'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useToast } from './Toast'
import { cx } from './ui'

const MAX = 2 * 1024 * 1024
const OK = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Envia a imagem para o bucket público "kivora-media" do Supabase Storage, na pasta do estabelecimento
 * (a política criada em supabase/storage_setup.sql só permite escrita aos membros daquele estabelecimento).
 */
export function ImageField({ label, value, onChange, establishmentId, folder, round, wide }: {
  label: string; value?: string; onChange: (url?: string) => void; establishmentId: string; folder: string; round?: boolean; wide?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function pick(file?: File) {
    if (!file) return
    if (!OK.includes(file.type)) return toast.err('Use uma imagem JPG, PNG ou WebP.')
    if (file.size > MAX) return toast.err('A imagem deve ter no máximo 2 MB.')
    setBusy(true)
    const ext = file.type.split('/')[1].replace('jpeg', 'jpg')
    const path = `${establishmentId}/${folder}/${crypto.randomUUID()}.${ext}`
    const { error } = await supabase.storage.from('kivora-media').upload(path, file, { contentType: file.type, cacheControl: '31536000' })
    setBusy(false)
    if (error) return toast.err('Não foi possível enviar a imagem. Verifique se o armazenamento foi configurado no Supabase.')
    onChange(supabase.storage.from('kivora-media').getPublicUrl(path).data.publicUrl)
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-medium text-slate-300">{label}</span>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} disabled={busy}
          className={cx('relative grid shrink-0 place-items-center overflow-hidden border border-dashed border-white/20 bg-ink-850 text-slate-400 transition hover:border-brand-500 hover:text-brand-300',
            round ? 'h-16 w-16 rounded-full' : wide ? 'h-20 w-40 rounded-xl' : 'h-16 w-16 rounded-xl')} aria-label={`Enviar ${label}`}>
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5" />}
          {busy && <span className="absolute inset-0 grid place-items-center bg-black/60"><Loader2 className="h-5 w-5 animate-spin" /></span>}
        </button>
        <div className="flex flex-col items-start gap-1 text-xs text-slate-400">
          <span>JPG, PNG ou WebP · até 2 MB</span>
          {value && <button type="button" onClick={() => onChange(undefined)} className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"><Trash2 className="h-3 w-3" />Remover</button>}
        </div>
      </div>
      <input ref={input} type="file" accept={OK.join(',')} hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
    </div>
  )
}
