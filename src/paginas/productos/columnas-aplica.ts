import { useQuery } from '@tanstack/react-query'
import { leerEstadoIa, type CampoIa } from '@/api'
import { CLAVE_IA } from '../agente-ia/claves'

/** Columnas de «Aplica a»: los datos que piden los asistentes con herramientas y que filtran productos (marca, modelo, año, talla…). */
export function useColumnasAplica(): CampoIa[] {
  const estado = useQuery({ queryKey: CLAVE_IA, queryFn: leerEstadoIa, retry: false, staleTime: 60_000 })
  const vistos = new Map<string, CampoIa>()
  for (const agente of estado.data?.agentes ?? []) {
    if (!agente.herramientas.activo) continue
    for (const campo of agente.herramientas.campos) {
      if ((campo.tipo === 'dato' || campo.prefijo !== null) && !vistos.has(campo.clave)) vistos.set(campo.clave, campo)
    }
  }
  return [...vistos.values()]
}
