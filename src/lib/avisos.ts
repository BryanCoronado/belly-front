import { ErrorSolicitud } from '@/api'
import { toast } from 'sonner'

export function avisoExito(titulo: string, descripcion?: string) {
  toast.success(titulo, { description: descripcion })
}

export function avisoError(error: unknown, titulo = 'Algo salió mal') {
  const meta = error instanceof ErrorSolicitud ? error.meta : undefined
  const descripcion = error instanceof Error ? error.message : 'Inténtalo de nuevo.'
  toast.error(meta?.titulo || titulo, {
    description: meta?.solucion ? `${descripcion}\n\nCómo resolverlo: ${meta.solucion}` : descripcion,
    duration: meta ? 12_000 : 5_000,
  })
}

export function avisoInfo(titulo: string, descripcion?: string) {
  toast.info(titulo, { description: descripcion })
}

export function avisoConversacion(titulo: string, descripcion: string | undefined, alAbrir: () => void) {
  toast(titulo, {
    description: descripcion,
    duration: 6_000,
    action: {
      label: 'Abrir',
      onClick: alAbrir,
    },
  })
}
