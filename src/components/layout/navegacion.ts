import {
  AlarmClock,
  BookImage,
  Bot,
  Boxes,
  CalendarDays,
  CircleUserRound,
  Eye,
  FolderKanban,
  Headset,
  LayoutDashboard,
  MessageCircleMore,
  MessagesSquare,
  Send,
  ShieldBan,
  Smartphone,
  UserRoundSearch,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import type { GrupoMenu, ModuloMenu } from '@/api'
import { IconoWhatsapp } from '@/components/IconoWhatsapp'

type IconoNav = LucideIcon | ComponentType<{ className?: string }>

export type EnlaceNavegacion = {
  titulo: string
  ruta: string
  icono: IconoNav
  tono: string
  hijos?: EnlaceNavegacion[]
}

export type GrupoNavegacion = {
  titulo: string
  enlaces: EnlaceNavegacion[]
}

const ICONOS: Record<string, IconoNav> = {
  house_alt: LayoutDashboard,
  message: MessagesSquare,
  chat: MessageCircleMore,
  person_alt: UserRoundSearch,
  people: CircleUserRound,
  store: Boxes,
  book: BookImage,
  whatsapp: IconoWhatsapp,
  bot: Bot,
  sparkles: Bot,
  send: Send,
  clock: AlarmClock,
  calendar: CalendarDays,
  wallet: Wallet,
}

const TONOS = [
  'bg-emerald-100 text-emerald-700',
  'bg-sky-100 text-sky-700',
  'bg-violet-100 text-violet-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-teal-100 text-teal-700',
  'bg-indigo-100 text-indigo-700',
  'bg-orange-100 text-orange-700',
]

const TONO_RUTA: Record<string, string> = {
  '/inicio': 'bg-emerald-100 text-emerald-700',
  '/panel': 'bg-emerald-100 text-emerald-700',
  '/dashboard': 'bg-emerald-100 text-emerald-700',
  '/equipo': 'bg-violet-100 text-violet-700',
  '/cuenta': 'bg-violet-100 text-violet-700',
  '/chats': 'bg-sky-100 text-sky-700',
  '/supervision': 'bg-indigo-100 text-indigo-700',
  '/conversaciones/chat/mis_clientes': 'bg-amber-100 text-amber-700',
  '/clientes': 'bg-amber-100 text-amber-700',
  '/lista-negra': 'bg-rose-100 text-rose-700',
  '/citas': 'bg-sky-100 text-sky-700',
  '/envios': 'bg-lime-100 text-lime-700',
  '/recordatorios': 'bg-amber-100 text-amber-700',
  '/asesores': 'bg-teal-100 text-teal-700',
  '/automatizacion': 'bg-violet-100 text-violet-700',
  '/agente-ia': 'bg-zinc-100 text-zinc-700',
  '/productos': 'bg-orange-100 text-orange-700',
  '/catalogo': 'bg-orange-100 text-orange-700',
  '/plantillas': 'bg-cyan-100 text-cyan-700',
  '/integraciones': 'bg-green-100 text-green-700',
  '/integraciones/whatsapp': 'bg-green-100 text-green-700',
  '/integraciones/app-asesor': 'bg-emerald-100 text-emerald-700',
  '/integraciones/costos': 'bg-lime-100 text-lime-700',
  '/integraciones/catalogo': 'bg-orange-100 text-orange-700',
}

const RUTAS_FRONT: Record<string, string> = {
  '/dashboard': '/panel',
  '/inicio': '/panel',
  '/conversaciones/chat': '/chats',
  '/conversaciones/chat/mis_conversaciones': '/chats',
  '/conversaciones/chat/mis_plantillas': '/plantillas',
  '/conversaciones/configuracion': '/integraciones/whatsapp',
  '/integraciones/catalogo': '/catalogo',
  '/leads': '/clientes',
  '/leads/clientes': '/clientes',
  '/leads/lista-negra': '/lista-negra',
}

export const CUENTA: EnlaceNavegacion = {
  titulo: 'Membresía',
  ruta: '/cuenta',
  icono: Wallet,
  tono: TONO_RUTA['/cuenta'],
}

export const EQUIPO: EnlaceNavegacion = {
  titulo: 'Equipo',
  ruta: '/equipo',
  icono: Users,
  tono: TONO_RUTA['/equipo'],
}

export const SUPERVISION: EnlaceNavegacion = {
  titulo: 'Supervisión',
  ruta: '/supervision',
  icono: Eye,
  tono: TONO_RUTA['/supervision'],
}

export const NAVEGACION: GrupoNavegacion[] = [
  {
    titulo: 'General',
    enlaces: [{ titulo: 'Dashboard', ruta: '/panel', icono: LayoutDashboard, tono: TONO_RUTA['/inicio'] }],
  },
  {
    titulo: 'Atención',
    enlaces: [
      {
        titulo: 'Chat',
        ruta: '/chats',
        icono: MessagesSquare,
        tono: TONO_RUTA['/chats'],
        hijos: [
          { titulo: 'Mis conversaciones', ruta: '/chats', icono: MessageCircleMore, tono: TONO_RUTA['/chats'] },
          { titulo: 'Respuestas rápidas', ruta: '/plantillas', icono: FolderKanban, tono: TONO_RUTA['/plantillas'] },
        ],
      },
      {
        titulo: 'Clientes',
        ruta: '/clientes',
        icono: UserRoundSearch,
        tono: TONO_RUTA['/clientes'],
        hijos: [
          { titulo: 'Todos los clientes', ruta: '/clientes', icono: CircleUserRound, tono: TONO_RUTA['/clientes'] },
          { titulo: 'Lista negra', ruta: '/lista-negra', icono: ShieldBan, tono: TONO_RUTA['/lista-negra'] },
        ],
      },
      { titulo: 'Citas', ruta: '/citas', icono: CalendarDays, tono: TONO_RUTA['/citas'] },
      { titulo: 'Envíos masivos', ruta: '/envios', icono: Send, tono: TONO_RUTA['/envios'] },
      { titulo: 'Recordatorios', ruta: '/recordatorios', icono: AlarmClock, tono: TONO_RUTA['/recordatorios'] },
      { titulo: 'Asesores', ruta: '/asesores', icono: Headset, tono: TONO_RUTA['/asesores'] },
      { titulo: 'Respuestas automáticas', ruta: '/automatizacion', icono: Bot, tono: TONO_RUTA['/automatizacion'] },
      { titulo: 'Asistente IA', ruta: '/agente-ia', icono: Bot, tono: TONO_RUTA['/agente-ia'] },
    ],
  },
  {
    titulo: 'Catálogo',
    enlaces: [
      { titulo: 'Productos y servicios', ruta: '/productos', icono: Boxes, tono: TONO_RUTA['/productos'] },
      { titulo: 'Mi Catálogo', ruta: '/catalogo', icono: BookImage, tono: TONO_RUTA['/catalogo'] },
    ],
  },
  {
    titulo: 'Integraciones',
    enlaces: [{ titulo: 'Integraciones', ruta: '/integraciones', icono: Smartphone, tono: TONO_RUTA['/integraciones'] }],
  },
]

export const COSTOS_WHATSAPP: EnlaceNavegacion = {
  titulo: 'Costos WhatsApp',
  ruta: '/integraciones/costos',
  icono: Wallet,
  tono: TONO_RUTA['/integraciones/costos'],
}

export const INTEGRACIONES: EnlaceNavegacion = {
  titulo: 'Integraciones',
  ruta: '/integraciones',
  icono: Smartphone,
  tono: TONO_RUTA['/integraciones'],
}

export function rutaFront(url: string): string {
  if (!url) {
    return ''
  }
  return RUTAS_FRONT[url] ?? url
}

export function gruposDesdeMenu(grupos: GrupoMenu[]): GrupoNavegacion[] {
  return grupos
    .map((grupo) => ({
      titulo: grupo.grupo,
      enlaces: grupo.modulos.map((modulo, indice) => enlaceDesdeModulo(modulo, indice)).filter((enlace) => enlace.ruta),
    }))
    .filter((grupo) => grupo.enlaces.length > 0)
}

export function tituloDeRuta(ruta: string): string {
  if (ruta === '/catalogo/lab' || ruta.startsWith('/catalogo/lab')) return 'Constructor'
  return (
    moduloDeRuta(ruta)?.titulo ?? (ruta === '/perfil' ? 'Mi perfil' : ruta === '/tutoriales' ? 'Tutoriales' : '')
  )
}

export function moduloDeRuta(ruta: string): EnlaceNavegacion | null {
  if (ruta === '/perfil') {
    return { titulo: 'Mi perfil', ruta: '/perfil', icono: CircleUserRound, tono: 'bg-violet-100 text-violet-700' }
  }
  if (ruta === '/tutoriales') {
    return { titulo: 'Tutoriales', ruta: '/tutoriales', icono: Eye, tono: 'bg-sky-100 text-sky-700' }
  }
  if (ruta === '/catalogo/lab' || ruta.startsWith('/catalogo/lab')) {
    return { titulo: 'Constructor', ruta: '/catalogo/lab', icono: BookImage, tono: TONO_RUTA['/catalogo'] }
  }
  const plano = aplanar([...NAVEGACION.flatMap((grupo) => grupo.enlaces), CUENTA, EQUIPO, SUPERVISION, INTEGRACIONES, COSTOS_WHATSAPP])
  return (
    plano.find((item) => item.ruta === ruta) ??
    plano.find((item) => ruta.startsWith(item.ruta) && item.ruta !== '/panel' && item.ruta !== '/') ??
    null
  )
}

function enlaceDesdeModulo(modulo: ModuloMenu, indice = 0): EnlaceNavegacion {
  const ruta = rutaFront(modulo.url)
  return {
    titulo: modulo.nombre,
    ruta,
    icono: ICONOS[modulo.icon] ?? LayoutDashboard,
    tono: TONO_RUTA[ruta] ?? TONOS[indice % TONOS.length],
    hijos: modulo.hijos?.length ? modulo.hijos.map((hijo, i) => enlaceDesdeModulo(hijo, i)) : undefined,
  }
}

function aplanar(enlaces: EnlaceNavegacion[]): EnlaceNavegacion[] {
  return enlaces.flatMap((enlace) => [enlace, ...(enlace.hijos ? aplanar(enlace.hijos) : [])])
}
