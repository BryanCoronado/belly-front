import { useQuery } from '@tanstack/react-query'
import { leerMisPermisos, type MiPermiso } from '@/api'
import { esAdministrador, leerSesion } from '@/sesion'

export const PERMISO_CHAT = 'mod_conversaciones_chat_access'
export const PERMISO_CLIENTES = 'mod_leads_clientes_access'
export const PERMISO_IMAGENES = 'imagenes_access'
export const PERMISO_VIDEOS = 'videos_access'
export const PERMISO_DOCUMENTOS = 'documentos_access'
export const PERMISO_CAMARA = 'camara_access'
export const PERMISO_PLANTILLAS = 'plantillas_mensajes_access'

export type AccionPermiso = 'acc_lectura' | 'acc_crear' | 'acc_actualizar' | 'acc_eliminar'

const activo = (valor: number | boolean | undefined) => valor === true || Number(valor) === 1

/** Permisos del rol de quien está en sesión. El administrador de la empresa puede todo. */
export function usePermisos() {
  const admin = esAdministrador(leerSesion()?.usuario)
  const consulta = useQuery({
    queryKey: ['mis-permisos'],
    queryFn: leerMisPermisos,
    enabled: !admin && Boolean(leerSesion()?.token),
    staleTime: 60_000,
  })

  function puede(alias: string, accion: AccionPermiso = 'acc_lectura') {
    if (admin) return true
    const fila = consulta.data?.find((permiso) => permiso.alias === alias)
    return activo(fila?.[accion])
  }

  return { puede, listo: admin || consulta.isFetched, permisos: (consulta.data ?? []) as MiPermiso[] }
}
