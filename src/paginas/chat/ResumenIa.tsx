import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, Sparkles } from 'lucide-react'
import { leerResumenIa } from '@/api'
import { cn } from '@/lib/utils'
import { TarjetaResumenIa } from '../agente-ia/TarjetaResumenIa'

/**
 * Lo que el asistente IA supo del cliente (vehículo, talla…), lo que le cotizó y, si pasó el chat, el pedido.
 * Se abre solo cuando el asistente dejó un pedido, para que el vendedor no tenga que leer todo el chat.
 */
export function ResumenIa({ idConversacion, totalMensajes }: { idConversacion: number; totalMensajes: number }) {
  const [abierto, setAbierto] = useState<boolean | null>(null)
  const resumen = useQuery({
    queryKey: ['ia-resumen', idConversacion, totalMensajes],
    queryFn: () => leerResumenIa(idConversacion),
    staleTime: 15_000,
    retry: false,
  })

  const datos = resumen.data
  if (!datos) {
    return null
  }

  const desplegado = abierto ?? datos.pedido !== null
  const titulo = datos.pedido ? `Pedido: ${datos.pedido.producto}` : datos.datos.map((d) => d.valor).join(' · ') || datos.busca || 'Lo que supo del cliente'

  return (
    <div className="shrink-0 border-b border-[var(--wa-borde)] bg-[var(--wa-panel)] text-[13px]">
      <button
        type="button"
        onClick={() => setAbierto(!desplegado)}
        aria-expanded={desplegado}
        className="flex w-full items-center gap-2 px-4 py-1.5 text-left hover:bg-black/5"
      >
        <Sparkles className="size-3.5 shrink-0 text-[var(--wa-verde)]" />
        <span className="min-w-0 flex-1 truncate font-medium text-[var(--wa-texto)]">
          {datos.agente} <span className="font-normal text-[var(--wa-muted)]">· {titulo}</span>
        </span>
        <ChevronDown className={cn('size-3.5 text-[var(--wa-muted)] transition-transform', desplegado && 'rotate-180')} />
      </button>
      {desplegado ? (
        <div className="px-4 pb-3">
          <TarjetaResumenIa resumen={datos} compacta />
        </div>
      ) : null}
    </div>
  )
}
