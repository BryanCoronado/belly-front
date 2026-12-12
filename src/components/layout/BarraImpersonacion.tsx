import { ArrowLeft } from 'lucide-react'
import { salirImpersonacion, type UsuarioSesion } from '@/sesion'

export function BarraImpersonacion({ usuario }: { usuario: UsuarioSesion }) {
  if (!usuario.impersonando) {
    return null
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-violet-700 px-4 py-1.5 text-center text-sm text-white">
      <span>
        Estás dentro de <b>{usuario.empresa_nombre || usuario.empresa}</b> como su administrador
      </span>
      <button type="button" className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline" onClick={salirImpersonacion}>
        <ArrowLeft className="size-3.5" />
        Volver al panel
      </button>
    </div>
  )
}
