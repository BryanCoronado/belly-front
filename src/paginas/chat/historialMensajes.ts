import type { QueryClient } from '@tanstack/react-query'
import type { MensajeChat } from '@/api'

export type HistorialMensajes = {
  lista: MensajeChat[]
  hayAnteriores: boolean
}

export type PiezaMensaje = Omit<Partial<MensajeChat>, 'contesta'> & {
  id: number
  contesta?: MensajeChat['contesta'] | null
}

type AvisoChat = {
  id_conversacion?: number
  motivo?: string
  id_mensaje?: number
  id_estado?: number
  emoji?: string
  de?: 'cliente' | 'negocio'
  reaccion?: { emoji?: string; de?: 'cliente' | 'negocio' }
  pieza?: PiezaMensaje
}

export function claveHistorial(idConversacion: number) {
  return ['mensajes', idConversacion] as const
}

export function incorporar(lista: MensajeChat[], pieza: MensajeChat): MensajeChat[] {
  const existente = lista.find((mensaje) => mensaje.id === pieza.id)
  if (existente) {
    return lista.map((mensaje) => (mensaje.id === pieza.id ? { ...mensaje, ...pieza, pendiente: false } : mensaje))
  }

  const provisional = [...lista].reverse().find(
    (mensaje) =>
      mensaje.pendiente &&
      mensaje.contesta === pieza.contesta &&
      (mensaje.mensaje ?? '') === (pieza.mensaje ?? '') &&
      (mensaje.media_type ?? null) === (pieza.media_type ?? null),
  )
  if (provisional) {
    return lista.map((mensaje) =>
      mensaje.id === provisional.id ? { ...mensaje, ...pieza, pendiente: false, media_url: pieza.media_url || mensaje.media_url } : mensaje,
    )
  }

  return [...lista, pieza]
}

function conReaccion(lista: MensajeChat[], idMensaje: number, emoji: string, de: 'cliente' | 'negocio'): MensajeChat[] {
  return lista.map((mensaje) => {
    if (mensaje.id !== idMensaje) return mensaje
    const otras = (mensaje.reacciones ?? []).filter((reaccion) => reaccion.de !== de)
    return { ...mensaje, reacciones: emoji ? [...otras, { emoji, de }] : otras }
  })
}

/** Actualiza el chat abierto sin volver a pedir todos los mensajes. Devuelve false si ese chat no está en memoria. */
export function aplicarAvisoEnCache(consultas: QueryClient, aviso: AvisoChat): boolean {
  const id = Number(aviso.id_conversacion)
  if (!id) return false
  const actual = consultas.getQueryData<HistorialMensajes>(claveHistorial(id))
  if (!actual) return false

  const reaccion = aviso.reaccion
  const idMensaje = Number(aviso.id_mensaje)
  if (reaccion && idMensaje > 0) {
    consultas.setQueryData<HistorialMensajes>(claveHistorial(id), {
      ...actual,
      lista: conReaccion(actual.lista, idMensaje, reaccion.emoji ?? '', reaccion.de === 'negocio' ? 'negocio' : 'cliente'),
    })
    return true
  }

  if (aviso.motivo === 'reaccion' && idMensaje > 0) {
    consultas.setQueryData<HistorialMensajes>(claveHistorial(id), {
      ...actual,
      lista: conReaccion(actual.lista, idMensaje, aviso.emoji ?? '', aviso.de === 'negocio' ? 'negocio' : 'cliente'),
    })
    return true
  }

  if (aviso.motivo === 'estado' && idMensaje > 0 && Number(aviso.id_estado) > 0) {
    const estado = Number(aviso.id_estado)
    consultas.setQueryData<HistorialMensajes>(claveHistorial(id), {
      ...actual,
      lista: actual.lista.map((mensaje) => (mensaje.id === idMensaje ? { ...mensaje, id_estado: estado, pendiente: false } : mensaje)),
    })
    return true
  }

  if (aviso.pieza?.id) {
    const pieza = aviso.pieza
    const mensaje: MensajeChat = {
      id: pieza.id,
      id_conversacion: id,
      id_estado: Number(pieza.id_estado) || 1,
      mensaje: pieza.mensaje ?? null,
      contesta: pieza.contesta === 'bot' || pieza.contesta === 'usuario' ? pieza.contesta : 'cliente',
      media_type: pieza.media_type ?? null,
      media_url: pieza.media_url ?? null,
      cod_error: pieza.cod_error ?? null,
      created_at: pieza.created_at || new Date().toISOString(),
      id_mensaje_whatsapp: pieza.id_mensaje_whatsapp ?? null,
    }
    consultas.setQueryData<HistorialMensajes>(claveHistorial(id), {
      ...actual,
      lista: incorporar(actual.lista, mensaje),
    })
    return true
  }

  return false
}
