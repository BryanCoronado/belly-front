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

const TEXTO: Record<keyof ModulosPlan, [string, string]> = {
  catalogo: ['el catálogo', 'Negocio'],
  citas: ['las citas', 'Negocio'],
  recordatorios: ['los recordatorios', 'Negocio'],
  lista_negra: ['la lista negra', 'Negocio'],
  app: ['la app del asesor', 'Negocio'],
  reparto: ['el reparto automático', 'Equipo'],
  supervision: ['la supervisión', 'Equipo'],
  envios: ['los envíos masivos', 'Equipo'],
  dashboard: ['el dashboard', 'Equipo'],
  ia: ['el asistente IA', 'Equipo'],
}

export function moduloDeRutaPlan(ruta: string): keyof ModulosPlan | null {
  const limpia = ruta.split('?')[0] ?? ruta
  const encontrada = RUTAS.find(([prefijo]) => limpia === prefijo || limpia.startsWith(`${prefijo}/`))
  return encontrada ? encontrada[1] : null
}

export function textoModulo(modulo: keyof ModulosPlan): { que: string; plan: string } {
  const [que, plan] = TEXTO[modulo]
  return { que, plan }
}

export function useModulosPlan(): ModulosPlan | undefined {
  const cupo = useQuery({ queryKey: ['empresa-cupo'], queryFn: leerCupoEmpresa, staleTime: 60_000 })
  return cupo.data?.plan.modulos
}

export function planPermite(modulos: ModulosPlan | undefined, modulo: keyof ModulosPlan | null): boolean {
  if (!modulo || !modulos) return true
  return modulos[modulo] !== false
}
