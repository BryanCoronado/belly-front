import { useEffect } from 'react'
import { guardarSesion, type Sesion } from '@/sesion'

/** Recibe la sesión del dueño en el hash y abre el CRM en esta pestaña, sin tocar el panel. */
export function EntrarComo() {
  useEffect(() => {
    try {
      const crudo = decodeURIComponent(window.location.hash.replace(/^#/, ''))
      const sesion = JSON.parse(crudo) as Sesion
      if (!sesion?.token || !sesion.usuario?.usuario) {
        throw new Error('invalido')
      }
      guardarSesion({ ...sesion, usuario: { ...sesion.usuario, impersonando: true } })
      window.location.replace('/chats')
    } catch {
      window.location.replace('/operador/empresas')
    }
  }, [])

  return <p className="p-8 text-sm text-muted-foreground">Entrando a la cuenta…</p>
}
