import { useQuery } from '@tanstack/react-query'
import { Eye, Radio } from 'lucide-react'
import { listarPresenciaOperador, type PersonaEnWeb } from '@/api'
import { SECCIONES_WA } from '@/components/layout/seccionesWa'

const PANTALLAS = SECCIONES_WA.flatMap((seccion) => seccion.entradas.map((entrada) => [entrada.ruta, entrada.titulo] as const)).sort(
  (a, b) => b[0].length - a[0].length,
)

export function PresenciaWeb({ compacto = false }: { compacto?: boolean }) {
  const consulta = useQuery({
    queryKey: ['operador-presencia'],
    queryFn: listarPresenciaOperador,
    refetchInterval: 15_000,
  })
  const usando = consulta.data?.usando ?? []
  const mirando = consulta.data?.mirando ?? []

  return (
    <section id="presencia" className="superficie overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Radio className="size-4 text-emerald-600" />
          Conectados ahora
        </h2>
        <span className="text-xs text-muted-foreground">{usando.length === 1 ? '1 persona' : `${usando.length} personas`}</span>
      </div>
      {consulta.data?.disponible === false ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">Falta actualizar la base para ver quién está conectado.</p>
      ) : usando.length === 0 && !consulta.isPending ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">Nadie tiene el CRM ni la app abiertos en este momento.</p>
      ) : (
        <Lista personas={compacto ? usando.slice(0, 5) : usando} />
      )}
      {mirando.length > 0 ? (
        <div className="border-t">
          <p className="flex items-center gap-2 px-4 pt-3 text-xs font-medium text-muted-foreground">
            <Eye className="size-3.5" />
            Mirando una cuenta, sin contar como uso
          </p>
          <Lista personas={mirando} tenue />
        </div>
      ) : null}
    </section>
  )
}

function Lista({ personas, tenue = false }: { personas: PersonaEnWeb[]; tenue?: boolean }) {
  if (personas.length === 0) return null
  return (
    <ul className="divide-y">
      {personas.map((persona) => (
        <li key={`${persona.id}-${tenue ? 'mira' : 'usa'}`} className="flex items-start gap-3 px-4 py-3">
          <span className={tenue ? 'mt-1.5 size-2 shrink-0 rounded-full bg-zinc-300' : 'mt-1.5 size-2 shrink-0 rounded-full bg-emerald-500'} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {persona.nombre}
              <span className="font-normal text-muted-foreground"> · {persona.rol}</span>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {persona.empresa || 'Sin empresa'} · @{persona.usuario}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {persona.ruta.startsWith('/app') ? 'App' : 'Web'} · {nombrePantalla(persona.ruta)} · entró {hace(persona.desde)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

function nombrePantalla(ruta: string) {
  if (ruta.startsWith('/app')) return 'App de asesores'
  const exacta = PANTALLAS.find(([prefijo]) => prefijo === ruta)
  if (exacta) return exacta[1]
  const prefijo = PANTALLAS.find(([base]) => ruta.startsWith(`${base}/`))
  return prefijo?.[1] ?? 'Otra pantalla'
}

function hace(valor: string) {
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  const minutos = Math.max(0, Math.round((Date.now() - fecha.getTime()) / 60000))
  if (Number.isNaN(fecha.getTime()) || minutos < 1) return 'ahora'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.round(minutos / 60)
  return horas < 24 ? `hace ${horas} h` : `hace ${Math.round(horas / 24)} d`
}
