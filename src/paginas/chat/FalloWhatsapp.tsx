import type { ErrorMeta, MensajeChat } from '@/api'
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
    titulo: 'No se entregó',
    motivo: codigo
      ? `WhatsApp no entregó este mensaje (código ${codigo}).`
      : 'WhatsApp no entregó este mensaje y no envió un código.',
    solucion:
      'Si es una plantilla, confírmala en Meta (aprobada, idioma y variables). Si el código es 131042, revisa la facturación de la cuenta de WhatsApp Business. Luego vuelve a enviarla.',
    aviso: codigo ? `No se entregó (${codigo}).` : 'No se entregó.',
  }
}

export function FalloWhatsapp({
  error,
  compacto = false,
  className,
}: {
  error: ErrorMeta
  compacto?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] leading-snug text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-50',
        className,
      )}
      role="alert"
    >
      <p className="font-medium">
        {error.titulo}
        {error.codigo && error.codigo !== '—' ? (
          <span className="ml-1 font-normal text-rose-800/80 dark:text-rose-200/80">({error.codigo})</span>
        ) : null}
      </p>
      <p className={cn('mt-1', compacto && 'line-clamp-4')}>{error.motivo}</p>
      <p className="mt-1.5 text-rose-900/90 dark:text-rose-100/90">
        <span className="font-medium">Cómo resolverlo: </span>
        {error.solucion}
      </p>
    </div>
  )
}
