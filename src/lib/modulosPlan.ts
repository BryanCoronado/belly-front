import { useQuery } from '@tanstack/react-query'
import { leerCupoEmpresa, type ModulosPlan } from '@/api'

const RUTAS: [string, keyof ModulosPlan][] = [
  ['/integraciones/app-asesor', 'app'],
  ['/supervision', 'supervision'],
  ['/recordatorios', 'recordatorios'],
  ['/lista-negra', 'lista_negra'],
  ['/agente-ia', 'ia'],
  ['/productos', 'catalogo'],
  ['/catalogo', 'catalogo'],
  ['/envios', 'envios'],
  ['/dashboard', 'dashboard'],
  ['/panel', 'dashboard'],
  ['/citas', 'citas'],
]

/** Módulos en el orden en que se muestran, con su nombre para los avisos y para el panel del dueño. */
export const MODULOS: { id: keyof ModulosPlan; titulo: string; que: string }[] = [
  { id: 'catalogo', titulo: 'Catálogo y tienda', que: 'el catálogo' },
  { id: 'citas', titulo: 'Citas', que: 'las citas' },
  { id: 'recordatorios', titulo: 'Recordatorios', que: 'los recordatorios' },
  { id: 'lista_negra', titulo: 'Lista negra', que: 'la lista negra' },
  { id: 'app', titulo: 'App del asesor', que: 'la app del asesor' },
  { id: 'reparto', titulo: 'Reparto de chats y grupos', que: 'el reparto automático' },
  { id: 'supervision', titulo: 'Supervisión', que: 'la supervisión' },
  { id: 'envios', titulo: 'Envíos masivos', que: 'los envíos masivos' },
  { id: 'dashboard', titulo: 'Dashboard', que: 'el dashboard' },
  { id: 'ia', titulo: 'Asistente IA', que: 'el asistente IA' },
]

/** Igual que en la API: la IA atiende según el reparto, así que no va sin él. */
export const REQUIERE: Partial<Record<keyof ModulosPlan, (keyof ModulosPlan)[]>> = {
  ia: ['reparto'],
}

export function conDependencias(modulos: ModulosPlan): ModulosPlan {
  const salida = { ...modulos }
  for (const [modulo, necesita] of Object.entries(REQUIERE) as [keyof ModulosPlan, (keyof ModulosPlan)[]][]) {
    if (salida[modulo]) for (const otro of necesita) salida[otro] = true
  }
  return salida
}

export function moduloDeRutaPlan(ruta: string): keyof ModulosPlan | null {
  const limpia = ruta.split('?')[0] ?? ruta
  const encontrada = RUTAS.find(([prefijo]) => limpia === prefijo || limpia.startsWith(`${prefijo}/`))
  return encontrada ? encontrada[1] : null
}

/** Qué es el módulo y desde qué plan viene (null si ningún plan que se ofrece lo trae). */
export function textoModulo(modulo: keyof ModulosPlan, desde?: Partial<Record<keyof ModulosPlan, string>>): { que: string; plan: string | null } {
  const que = MODULOS.find((m) => m.id === modulo)?.que ?? 'esta parte'
  return { que, plan: desde?.[modulo] ?? null }
}

function useCupo() {
  return useQuery({ queryKey: ['empresa-cupo'], queryFn: leerCupoEmpresa, staleTime: 60_000 })
}

export function useModulosPlan(): ModulosPlan | undefined {
  return useCupo().data?.plan.modulos
}

export function useDesdePlan(): Partial<Record<keyof ModulosPlan, string>> | undefined {
  return useCupo().data?.desde
}

export function planPermite(modulos: ModulosPlan | undefined, modulo: keyof ModulosPlan | null): boolean {
  if (!modulo || !modulos) return true
  return modulos[modulo] !== false
}
