import { Phone } from 'lucide-react'
import type { NumeroConectado } from '@/api'
import { etiquetaNumero } from '@/hooks/use-whatsapp'
import { cn } from '@/lib/utils'

/** Solo se muestra si la empresa tiene más de un número conectado. */
export function SelectorNumero({
  numeros,
  idApp,
  alElegir,
  ayuda = 'Las plantillas y la ventana de 24 horas son de cada número.',
}: {
  numeros: NumeroConectado[]
  idApp: number | null
  alElegir: (id: number) => void
  ayuda?: string
}) {
  if (numeros.length < 2) {
    return null
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-[#111b21]">¿Desde qué número?</p>
      <div className="flex flex-wrap gap-2">
        {numeros.map((numero) => {
          const elegido = numero.id === idApp
          return (
            <button
              key={numero.id}
              type="button"
              onClick={() => alElegir(numero.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors',
                elegido ? 'border-[#008069] bg-[#d9fdd3] text-[#005c4b]' : 'bg-white text-[#3b4a54] hover:bg-[#f0f2f5]',
              )}
            >
              <Phone className="size-3.5" />
              {etiquetaNumero(numero)}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-[#8696a0]">{ayuda}</p>
    </div>
  )
}
