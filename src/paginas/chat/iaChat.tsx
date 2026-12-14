import { Sparkles } from 'lucide-react'
import type { ConversacionChat } from '@/api'
import { cn } from '@/lib/utils'

type ConIa = Pick<ConversacionChat, 'ia_activa' | 'ia_agente_nombre'>

export function iaAtiende(chat: ConIa | null | undefined): boolean {
  return Number(chat?.ia_activa) === 1 || chat?.ia_activa === true
}

export function nombreAsistenteChat(chat: ConIa | null | undefined): string {
  const nombre = chat?.ia_agente_nombre?.trim()
  return nombre || 'Asistente IA'
}

export function InsigniaIaChat({ chat, className }: { chat: ConIa | null | undefined; className?: string }) {
  if (!iaAtiende(chat)) return null
  const nombre = nombreAsistenteChat(chat)
  return (
    <span
      title={`${nombre} está atendiendo`}
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full bg-fuchsia-600/90 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase',
        className,
      )}
    >
      <Sparkles className="size-3 shrink-0" />
      <span className="truncate">{nombre}</span>
    </span>
  )
}