import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import { anunciarPresencia, leerContadoresChat, leerDestinoAviso, leerPerfil } from '@/api'
import { aplicarAvisoEnCache } from '@/paginas/chat/historialMensajes'
import { useAvisos } from '@/hooks/use-avisos'
import { avisoConversacion } from '@/lib/avisos'
import { chatSilenciado, leerPrefsAviso, marcarAvisosLeidos, registrarAviso } from '@/lib/preferencias-aviso'
import { pedirPermisoAvisos, tocarAviso } from '@/lib/sonido-aviso'
import {
  esAdministrador,
  expulsarPorCuentaSuspendida,
  expulsarPorEmpresaPausada,
  leerSesion,
  marcarCuentaSuspendida,
  sincronizarCuenta,
} from '@/sesion'

type Aviso = {
  id_conversacion?: number
  id_usuario?: number | null
  es_bot?: number
  id_aviso_ia?: number | null
  para?: number[]
  nombre?: string | null
  preview?: string | null
  contesta?: 'cliente' | 'usuario' | 'bot' | null
  motivo?: 'mensaje' | 'asignada' | 'estado' | 'actualizacion' | 'reaccion'
  id_mensaje?: number
  id_estado?: number
  emoji?: string
  de?: 'cliente' | 'negocio'
  reaccion?: { emoji?: string; de?: 'cliente' | 'negocio' }
  pieza?: {
    id: number
    id_estado?: number
    mensaje?: string | null
    contesta?: 'cliente' | 'usuario' | 'bot' | null
    media_type?: string | null
    media_url?: string | null
    id_mensaje_whatsapp?: string | null
    cod_error?: string | null
    created_at?: string
  }
}

const URL_SOCKET = import.meta.env.VITE_SOCKET_URL || undefined

function mismoId(a: unknown, b: unknown): boolean {
  const izq = Number(a)
  const der = Number(b)
  return izq > 0 && der > 0 && izq === der
}

/** Un solo socket para toda la app: refresca chats y avisa con sonido a quien corresponde. */
export function useTiempoReal() {
  const consultas = useQueryClient()
  const ubicacion = useLocation()
  const ir = useNavigate()
  const abierto = useRef({ ruta: '', chat: 0 })
  const ultimo = useRef({ id: 0, cuando: 0 })

  const perfil = useQuery({
    queryKey: ['perfil'],
    queryFn: leerPerfil,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    enabled: Boolean(leerSesion()?.token),
  })
  const cuenta = perfil.data?.cuenta
  useEffect(() => sincronizarCuenta(cuenta), [cuenta])
  const idAvisoIa = useRef<number | null>(null)
  idAvisoIa.current = perfil.data?.empresa.id_aviso_ia ?? null

  abierto.current = {
    ruta: ubicacion.pathname,
    chat: Number(new URLSearchParams(ubicacion.search).get('c')) || 0,
  }

  useEffect(() => {
    if (leerSesion()?.usuario.impersonando) return
    if (abierto.current.chat) marcarAvisosLeidos(abierto.current.chat)
  }, [ubicacion.pathname, ubicacion.search])

  useEffect(() => {
    if (!leerSesion()?.token) return
    let timer = 0
    const enviar = () => {
      if (document.visibilityState !== 'visible') return
      void anunciarPresencia(window.location.pathname).catch(() => undefined)
    }
    const arrancar = () => {
      window.clearInterval(timer)
      if (document.visibilityState !== 'visible') return
      enviar()
      timer = window.setInterval(enviar, 20_000)
    }
    arrancar()
    document.addEventListener('visibilitychange', arrancar)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', arrancar)
    }
  }, [ubicacion.pathname])

  useTituloPagina()

  useEffect(() => {
    const token = leerSesion()?.token
    if (!token) return

    const alInteractuar = () => pedirPermisoAvisos()
    window.addEventListener('pointerdown', alInteractuar, { once: true })

    const refrescarListas = () => {
      consultas.invalidateQueries({ queryKey: ['chats'] })
      consultas.invalidateQueries({ queryKey: ['chats-contadores'] })
      consultas.invalidateQueries({ queryKey: ['supervision'] })
    }

    const socket = io(URL_SOCKET, { auth: { token }, transports: ['websocket', 'polling'] })

    socket.on('mensaje', (aviso: Aviso) => {
      if (aviso.id_conversacion) {
        const aplicado = aplicarAvisoEnCache(consultas, aviso)
        if (!aplicado && aviso.motivo !== 'estado') {
          void consultas.invalidateQueries({ queryKey: ['mensajes', aviso.id_conversacion] })
        }
      }
      refrescarListas()
      void avisarSiCorresponde(aviso)
    })
    socket.on('conversacion', (aviso: Aviso) => {
      if (aviso.id_conversacion) {
        void consultas.invalidateQueries({ queryKey: ['conversacion', aviso.id_conversacion] })
      }
      refrescarListas()
      void avisarSiCorresponde(aviso)
    })
    socket.on('contadores', refrescarListas)
    socket.on('sesion', (datos: { motivo?: string }) => {
      if (datos?.motivo === 'pausada') {
        expulsarPorEmpresaPausada()
        return
      }
      if (datos?.motivo === 'suspendida') {
        if (esAdministrador(leerSesion()?.usuario)) {
          marcarCuentaSuspendida()
        } else {
          expulsarPorCuentaSuspendida()
          return
        }
      }
      if (datos?.motivo === 'suspendida' || datos?.motivo === 'reactivada' || datos?.motivo === 'pagada') {
        void consultas.invalidateQueries({ queryKey: ['perfil'] })
        void consultas.invalidateQueries({ queryKey: ['cuenta-empresa'] })
      }
    })
    socket.io.on('reconnect', () => {
      void consultas.invalidateQueries({ queryKey: ['mensajes'] })
      refrescarListas()
    })

    async function avisarSiCorresponde(aviso: Aviso) {
      const id = Number(aviso.id_conversacion)
      const yo = leerSesion()?.usuario
      if (!id || !yo) return
      if (aviso.motivo === 'estado' || aviso.motivo === 'actualizacion') return

      const ahora = Date.now()
      if (ultimo.current.id === id && ahora - ultimo.current.cuando < 1_400) return

      const resuelto = await completarAviso(aviso)
      if (!esParaMi(resuelto, yo.id, idAvisoIa.current)) return
      if (chatSilenciado(id)) return

      const viendoEsteChat =
        (abierto.current.ruta === '/chats' || abierto.current.ruta === '/supervision') &&
        abierto.current.chat === id &&
        document.visibilityState === 'visible'
      if (viendoEsteChat && resuelto.motivo !== 'reaccion') return

      ultimo.current = { id, cuando: ahora }

      const titulo =
        resuelto.motivo === 'reaccion'
          ? `${resuelto.nombre || 'Cliente'} reaccionó`
          : resuelto.motivo === 'asignada'
            ? `Nuevo chat · ${resuelto.nombre || 'Cliente'}`
            : resuelto.nombre || 'Nuevo mensaje'
      const descripcion =
        resuelto.motivo === 'reaccion'
          ? resuelto.preview || 'Reaccionó a un mensaje'
          : resuelto.preview || (resuelto.motivo === 'asignada' ? 'Conversación asignada' : 'Escribió un mensaje')
      const abrir = () => ir(`/chats?c=${id}`)

      registrarAviso({ idConversacion: id, titulo, descripcion })
      tocarAviso()
      avisoConversacion(titulo, descripcion, abrir)
      mostrarAvisoSistema(id, titulo, descripcion, abrir)
    }

    return () => {
      window.removeEventListener('pointerdown', alInteractuar)
      socket.disconnect()
    }
  }, [consultas, ir])
}

async function completarAviso(aviso: Aviso): Promise<Aviso> {
  if (Number(aviso.id_usuario) > 0 || Number(aviso.es_bot) === 1 || (aviso.para && aviso.para.length > 0)) {
    return aviso
  }

  const id = Number(aviso.id_conversacion)
  if (!id) return aviso

  try {
    const destino = await leerDestinoAviso(id)
    return {
      ...aviso,
      id_usuario: destino.id_usuario,
      es_bot: destino.es_bot ? 1 : 0,
      nombre: aviso.nombre || destino.nombre,
    }
  } catch {
    return aviso
  }
}

function esParaMi(aviso: Aviso, miId: number, idAvisoIa: number | null): boolean {
  if (aviso.para?.some((id) => mismoId(id, miId))) {
    return true
  }

  if (aviso.contesta && aviso.contesta !== 'cliente' && aviso.motivo !== 'asignada') {
    return false
  }

  if (Number(aviso.es_bot) === 1) {
    const destino = Number(idAvisoIa || aviso.id_aviso_ia || 0)
    if (destino > 0) return mismoId(destino, miId)
    return esAdministrador(leerSesion()?.usuario)
  }

  return mismoId(aviso.id_usuario, miId)
}

function useTituloPagina() {
  const prefs = useAvisos()
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible')
  const contadores = useQuery({
    queryKey: ['chats-contadores'],
    queryFn: leerContadoresChat,
    staleTime: 15_000,
    enabled: Boolean(leerSesion()?.token),
  })

  useEffect(() => {
    const alCambiar = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', alCambiar)
    return () => document.removeEventListener('visibilitychange', alCambiar)
  }, [])

  useEffect(() => {
    const bandeja = prefs.bandeja.filter((aviso) => !aviso.leido).length
    const noLeidos = Math.max(
      Number(contadores.data?.badge_chat || 0),
      Number(contadores.data?.mensajes_no_leidos || 0),
      bandeja,
    )
    const extra = noLeidos > 0 ? `(${noLeidos > 99 ? '99+' : noLeidos}) ` : ''
    document.title = !visible && noLeidos > 0 ? `${extra}Nuevo mensaje` : `${extra}Belly`
    return () => {
      document.title = 'Belly'
    }
  }, [contadores.data, prefs.bandeja, visible])
}

function mostrarAvisoSistema(idChat: number, titulo: string, cuerpo: string, alAbrir: () => void) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  if (!leerPrefsAviso().escritorio) return
  try {
    const n = new Notification(titulo, { body: cuerpo, tag: `chat-${idChat}` })
    n.onclick = () => {
      window.focus()
      alAbrir()
      n.close()
    }
  } catch {
    // el navegador puede bloquearlo si la pestaña no está activa
  }
}
