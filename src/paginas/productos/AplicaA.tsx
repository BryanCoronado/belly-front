import { Plus, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useColumnasAplica } from './columnas-aplica'

const MAX_FILAS = 200

const EJEMPLOS: Record<string, string> = { anio: '2016-2022', marca: 'Toyota', modelo: 'Hilux', motor: '2GD', vin: 'MR0HA3CD10' }

/**
 * A qué le sirve el producto. El asistente IA solo lo ofrece si calza con los datos del cliente.
 * Cada fila es una combinación: «Toyota · Hilux · 2016-2022». Varias opciones con «/»: «Hilux / Fortuner».
 */
export function AplicaA({ valor, alCambiar }: { valor: Record<string, string>[]; alCambiar: (filas: Record<string, string>[]) => void }) {
  const columnas = useColumnasAplica()

  if (!columnas.length) {
    return valor.length ? (
      <p className="text-xs text-muted-foreground">Tiene {valor.length} combinaciones guardadas. Para editarlas, configura los datos en el asistente IA.</p>
    ) : (
      <p className="rounded-lg bg-zinc-50 p-3 text-xs text-muted-foreground">
        Para indicar a qué le sirve (marca, modelo, año, talla…), primero elige esos datos en{' '}
        <Link to="/agente-ia" className="font-medium text-foreground underline">
          Asistente IA › Herramientas
        </Link>
        .
      </p>
    )
  }

  const poner = (i: number, clave: string, texto: string) => alCambiar(valor.map((fila, j) => (j === i ? { ...fila, [clave]: texto } : fila)))

  return (
    <div className="space-y-2">
      {valor.map((fila, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <div className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${columnas.length}, minmax(0, 1fr))` }}>
            {columnas.map((c) => (
              <Input
                key={c.clave}
                value={fila[c.clave] ?? ''}
                maxLength={120}
                placeholder={i === 0 ? `${c.etiqueta}${EJEMPLOS[c.clave] ? ` (${EJEMPLOS[c.clave]})` : ''}` : c.etiqueta}
                onChange={(e) => poner(i, c.clave, e.target.value)}
                className="h-9"
                aria-label={c.etiqueta}
              />
            ))}
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Quitar" onClick={() => alCambiar(valor.filter((_, j) => j !== i))}>
            <X />
          </Button>
        </div>
      ))}
      {valor.length < MAX_FILAS ? (
        <Button type="button" variant="outline" size="sm" onClick={() => alCambiar([...valor, {}])}>
          <Plus />
          Agregar combinación
        </Button>
      ) : null}
      <p className="text-xs text-muted-foreground">Deja vacío lo que no importa. Años como rango «2016-2022» o «2016+»; varias opciones con «/» (Hilux / Fortuner).</p>
    </div>
  )
}
