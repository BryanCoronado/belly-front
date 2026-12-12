import type { ErrorMeta, MensajeChat } from '@/api'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'


export function errorDeMensaje(mensaje: MensajeChat): ErrorMeta | null {
  if (mensaje.error_meta) {
    return mensaje.error_meta
  }
  const codigo = (mensaje.cod_error ?? '').trim()
  if (Number(mensaje.id_estado) !== 5 && codigo === '') {
    return null
  }

  return {
    codigo: codigo || '—',
    titulo: 'No llegó',
    motivo: codigo
      ? `WhatsApp no pudo entregar este mensaje (código ${codigo}).`
      : 'WhatsApp no pudo entregar este mensaje.',
    solucion: 'Si es una plantilla, revisa que esté aprobada y que el pago de Meta esté al día. Luego vuelve a enviarla.',
    aviso: codigo ? `No llegó (${codigo}).` : 'No llegó.',
  }
}

export function TextoFalloWhatsapp({ error }: { error: ErrorMeta }) {
  return (
    <div className="space-y-1.5 text-left">
      <p className="font-medium">
        {error.titulo}
        {error.codigo && error.codigo !== '—' ? <span className="ml-1 font-normal opacity-70">({error.codigo})</span> : null}
      </p>
      <p className="opacity-90">{error.motivo}</p>
      <p>
        <span className="font-medium">Qué puedes hacer: </span>
        {error.solucion}
      </p>
    </div>
  )
}

export function MarcaFalloWhatsapp({ error }: { error: ErrorMeta | null; claro?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger
        className="pointer-events-auto flex size-[15px] shrink-0 cursor-help items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white"
        aria-label={error?.titulo ?? 'No llegó. Pasa el cursor para ver por qué.'}
      >
        !
      </TooltipTrigger>
      <TooltipContent
        side="top"
        align="end"
        sideOffset={8}
        className="max-w-[18rem] flex-col items-start whitespace-normal bg-zinc-800 py-2.5 text-[12px] leading-snug text-zinc-50"
      >
        {error ? (
          <TextoFalloWhatsapp error={error} />
        ) : (
          <p>WhatsApp no pudo entregar este mensaje.</p>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

export function NotaFalloWhatsapp({ error, className }: { error: ErrorMeta; className?: string }) {
  return (
    <div className={cn('rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] leading-snug text-amber-950 dark:bg-amber-950/30 dark:text-amber-50', className)}>
      <TextoFalloWhatsapp error={error} />
    </div>
  )
}
