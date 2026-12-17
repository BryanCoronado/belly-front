import { useMutation, useQueryClient } from '@tanstack/react-query'
import EmojiPicker, { EmojiStyle, Theme } from 'emoji-picker-react'
import { SmilePlus } from 'lucide-react'
import { useState } from 'react'
import { reaccionarMensaje, type MensajeChat } from '@/api'
import { type HistorialMensajes } from './historialMensajes'
import { avisoError } from '@/lib/avisos'
import { useTema } from '@/lib/tema'
import { cn } from '@/lib/utils'

const RAPIDOS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

export function ReaccionMensaje({ mensaje, entrante }: { mensaje: MensajeChat; entrante: boolean }) {
  const wamid = mensaje.id_mensaje_whatsapp?.trim() || ''
  const [abierto, setAbierto] = useState(false)
  const [mas, setMas] = useState(false)
  const { oscuro } = useTema()
  const consultas = useQueryClient()
  const mia = mensaje.reacciones?.find((r) => r.de === 'negocio')?.emoji ?? ''
  const reaccion = useMutation({
    mutationFn: (emoji: string) => reaccionarMensaje(mensaje.id_conversacion, wamid, emoji === mia ? '' : emoji),
    onSuccess: (reacciones) => {
      setAbierto(false)
      setMas(false)
      consultas.setQueryData<HistorialMensajes>(['mensajes', mensaje.id_conversacion], (actual) =>
        actual
          ? {
              ...actual,
              lista: actual.lista.map((item) => (item.id === mensaje.id ? { ...item, reacciones } : item)),
            }
          : actual,
      )
    },
    onError: (error) => avisoError(error, 'No se pudo reaccionar'),
  })

  if (!wamid || mensaje.pendiente) return null

  return (
    <div className={cn('flex items-center gap-1', entrante ? 'justify-start' : 'justify-end')}>
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setAbierto((v) => !v)
            setMas(false)
          }}
          disabled={reaccion.isPending}
          className="hidden size-8 items-center justify-center rounded-full text-[var(--wa-muted)] hover:bg-black/5 hover:text-[var(--wa-texto)] sm:flex sm:opacity-0 sm:group-hover/burbuja:opacity-100"
          aria-label="Reaccionar"
          title="Reaccionar"
        >
          <SmilePlus className="size-4" />
        </button>
        {abierto ? (
          <div className={cn('absolute bottom-9 z-20 rounded-full bg-white p-1 shadow-md', entrante ? 'left-0' : 'right-0')}>
            {mas ? (
              <div className="w-[280px] overflow-hidden rounded-xl">
                <EmojiPicker
                  onEmojiClick={(dato) => reaccion.mutate(dato.emoji)}
                  theme={oscuro ? Theme.DARK : Theme.LIGHT}
                  emojiStyle={EmojiStyle.APPLE}
                  width={280}
                  height={320}
                  searchPlaceHolder="Buscar emoji"
                  previewConfig={{ showPreview: false }}
                />
              </div>
            ) : (
              <div className="flex items-center gap-0.5">
                {RAPIDOS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => reaccion.mutate(emoji)}
                    className={cn('rounded-full px-1.5 py-1 text-xl hover:bg-black/5', emoji === mia && 'bg-emerald-50')}
                    aria-label={`Reaccionar con ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
                <button type="button" onClick={() => setMas(true)} className="px-2 text-xs font-medium text-[var(--wa-muted)]">
                  Más
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
