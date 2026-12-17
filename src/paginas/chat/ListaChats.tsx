import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArrowLeft, Bell, BellOff, Clock3, LayoutDashboard, ListFilter, MessageCircle, MessagesSquare, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { useDeferredValue, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { actualizarClienteCrm, archivarChat, eliminarChat, guardarAjusteCrm, leerChats, leerChatsIa, leerContadoresChat, leerEstadoIa, type BandejaChat, type ConversacionChat, type EtiquetaCliente, type FiltrosChat } from '@/api'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { avisoError, avisoInfo } from '@/lib/avisos'
import { useModulosPlan } from '@/lib/modulosPlan'
import { alternarSilencio, chatSilenciado } from '@/lib/preferencias-aviso'
import { AvisoMeta } from '@/components/layout/AvisoMeta'
import { LimitesPlan } from '@/components/layout/LimitesPlan'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { PERMISO_CHAT, PERMISO_CLIENTES, usePermisos } from '@/lib/permisos'
import { etiquetaNumero, useWhatsappConectado } from '@/hooks/use-whatsapp'
import { esAdministrador, leerSesion } from '@/sesion'
import { useAjustesCrm } from '../clientes/crm'
import { fechaLista, leerFecha, nombreContacto, vistaPrevia } from './formato'
import { CLAVE_IA } from '../agente-ia/claves'
import { iaAtiende, nombreAsistenteChat } from './iaChat'
import {
  AvatarWa,
  IconoArchivados,
  IconoBuscar,
  IconoEtiqueta,
  IconoMenu,
  IconoNuevoChat,
  IconoTickDoble,
  IconoTickSimple,
} from './iconosWa'

const BANDEJAS: { id: BandejaChat; titulo: string }[] = [
  { id: 'activos', titulo: 'Todos' },
  { id: 'no_leidos', titulo: 'No leídos' },
  { id: 'pendientes', titulo: 'Por responder' },
]

export type ModoListaChats = 'tuyo' | number

type Props = {
  modo?: ModoListaChats
  alCambiarModo?: (modo: ModoListaChats) => void
  seleccionado: number | null
  alSeleccionar: (chat: ConversacionChat) => void
  alEliminarChat?: (id: number) => void
  className?: string
}

export function ListaChats({ modo = 'tuyo', alCambiarModo, seleccionado, alSeleccionar, alEliminarChat, className }: Props) {
  const navegar = useNavigate()
  const admin = esAdministrador(leerSesion()?.usuario)
  const conIaPlan = useModulosPlan()?.ia !== false
  const mostrarModoIa = admin && conIaPlan && Boolean(alCambiarModo)
  const idAgente = typeof modo === 'number' ? modo : null
  const enModoIa = idAgente !== null
  const agentesIa = useQuery({ queryKey: CLAVE_IA, queryFn: leerEstadoIa, enabled: mostrarModoIa, staleTime: 60_000 })
  const agenteElegido = agentesIa.data?.agentes.find((agente) => agente.id === idAgente) ?? null
  const conDashboard = useModulosPlan()?.dashboard !== false
  const [bandeja, setBandeja] = useState<BandejaChat>('activos')
  const [busqueda, setBusqueda] = useState('')
  const [filtros, setFiltros] = useState<FiltrosChat>({})
  const [mostrarFiltros, setMostrarFiltros] = useState(false)
  const busquedaDiferida = useDeferredValue(busqueda)
  const ajustes = useAjustesCrm()
  const hayFiltros = Boolean(filtros.id_etapa || filtros.id_etiqueta_cliente || (filtros.id_tipo ?? null) !== null)

  const chats = useQuery({
    queryKey: enModoIa ? ['chats-ia', busquedaDiferida, filtros] : ['chats', bandeja, busquedaDiferida, filtros],
    queryFn: () =>
      enModoIa ? leerChatsIa(busquedaDiferida, filtros) : leerChats(bandeja, busquedaDiferida, filtros),
  })
  const datosLista = enModoIa
    ? chats.data?.filter((chat) => Number(chat.ia_id_agente) === idAgente)
    : chats.data?.filter((chat) => !iaAtiende(chat))
  const contadores = useQuery({
    queryKey: ['chats-contadores'],
    queryFn: leerContadoresChat,
  })

  const cerrados = useQuery({
    queryKey: ['chats', 'archivados', '', {}],
    queryFn: () => leerChats('archivados', '', {}),
    staleTime: 60_000,
  })
  const archivados = cerrados.data?.length ?? 0

  const insignia: Partial<Record<BandejaChat, number>> = {
    no_leidos: contadores.data?.mensajes_no_leidos,
    pendientes: contadores.data?.falta_responder,
  }

  const enArchivados = bandeja === 'archivados'

  return (
    <aside className={cn('flex min-h-0 flex-col border-r border-[#e9edef] bg-[var(--wa-lista)] dark:border-[#222d34]', className)}>
      <div className="space-y-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <div className="flex h-10 items-center gap-1">
          {enArchivados ? (
            <button
              type="button"
              onClick={() => setBandeja('activos')}
              className="-ml-1 flex size-10 items-center justify-center rounded-full text-[var(--wa-icono)] hover:bg-black/[0.06]"
              aria-label="Volver a chats"
            >
              <ArrowLeft className="size-6" strokeWidth={1.8} />
            </button>
          ) : conDashboard ? (
            <Link
              to="/panel"
              className="-ml-1 flex size-10 items-center justify-center rounded-full text-[var(--wa-icono)] hover:bg-black/[0.06] md:hidden"
              title="Volver al CRM"
              aria-label="Volver al CRM"
            >
              <LayoutDashboard className="size-5" />
            </Link>
          ) : (
            <span className="size-10 md:hidden" />
          )}
          <p className={cn('text-[var(--wa-texto)]', enArchivados ? 'text-[16px] font-medium' : 'text-[22px] font-bold tracking-[-0.01em]')}>
            {enArchivados ? 'Archivados' : enModoIa ? agenteElegido?.nombre || 'Asistente' : 'Chats'}
          </p>
          <div className="ml-auto flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className="flex size-10 items-center justify-center rounded-full text-[var(--wa-icono)] hover:bg-black/[0.06] data-[popup-open]:bg-black/[0.08]"
                    aria-label="Menú"
                    title="Menú"
                  />
                }
              >
                <IconoMenu className="size-6" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel>Filtros CRM</DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => setMostrarFiltros((v) => !v)}
                  className={cn(hayFiltros && 'text-[var(--wa-verde)]')}
                >
                  <ListFilter />
                  {mostrarFiltros ? 'Ocultar filtros' : 'Etapa, tipo y etiqueta'}
                </DropdownMenuItem>
                {hayFiltros ? (
                  <DropdownMenuItem onClick={() => setFiltros({})}>
                    <X />
                    Quitar filtros
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <div className="space-y-2 px-2 py-1.5">
                  <LimitesPlan compacto />
                  <AvisoMeta compacto />
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setBandeja('archivados')}>
                  <IconoArchivados className="size-4" />
                  Archivados
                </DropdownMenuItem>
                {conDashboard ? (
                  <DropdownMenuItem onClick={() => navegar('/panel')}>
                    <LayoutDashboard />
                    Ir al CRM
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
            <button
              type="button"
              onClick={() => navegar('/clientes')}
              className="flex size-10 items-center justify-center rounded-full text-[var(--wa-icono)] hover:bg-black/[0.06]"
              aria-label="Nuevo chat"
              title="Nuevo chat"
            >
              <IconoNuevoChat className="size-6" />
            </button>
          </div>
        </div>

        <div className="relative" data-tour="buscar-chat">
          <IconoBuscar className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[var(--wa-muted)]" />
          <input
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder={enArchivados ? 'Buscar en archivados' : 'Buscar un chat o iniciar uno nuevo'}
            className="h-10 w-full rounded-full border border-transparent bg-[var(--wa-buscar)] pr-10 pl-12 text-[15px] text-[var(--wa-texto)] outline-none placeholder:text-[var(--wa-muted)] focus:border-[var(--wa-verde)] focus:bg-[var(--wa-cabecera)]"
            aria-label="Buscar conversación"
          />
          {busqueda ? (
            <button
              type="button"
              onClick={() => setBusqueda('')}
              className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-[var(--wa-muted)] hover:text-[var(--wa-texto)]"
              aria-label="Limpiar búsqueda"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        {mostrarFiltros ? (
          <div className="grid gap-1.5 rounded-xl bg-[var(--wa-panel)] p-2">
            <select
              aria-label="Etapa"
              className={CLASE_FILTRO}
              value={filtros.id_etapa ?? ''}
              onChange={(e) => setFiltros({ ...filtros, id_etapa: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">Todas las etapas</option>
              {ajustes.data?.etapas.map((etapa) => (
                <option key={etapa.id} value={etapa.id}>
                  {etapa.nombre}
                </option>
              ))}
            </select>
            <select
              aria-label="Tipo de cliente"
              className={CLASE_FILTRO}
              value={filtros.id_tipo ?? ''}
              onChange={(e) => setFiltros({ ...filtros, id_tipo: e.target.value === '' ? null : Number(e.target.value) })}
            >
              <option value="">Todos los tipos</option>
              {ajustes.data?.tipos.map((tipo) => (
                <option key={tipo.id} value={tipo.id}>
                  {tipo.nombre}
                </option>
              ))}
              <option value="0">Sin tipo</option>
            </select>
            <select
              aria-label="Etiqueta del cliente"
              className={CLASE_FILTRO}
              value={filtros.id_etiqueta_cliente ?? ''}
              onChange={(e) => setFiltros({ ...filtros, id_etiqueta_cliente: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">Todas las etiquetas</option>
              {ajustes.data?.etiquetas.map((etiqueta) => (
                <option key={etiqueta.id} value={etiqueta.id}>
                  {etiqueta.nombre}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {mostrarModoIa && !enArchivados ? (
          <div className="flex gap-1 overflow-x-auto rounded-lg bg-[var(--wa-buscar)] p-1" role="tablist" aria-label="Bandeja de chats">
            <button
              type="button"
              role="tab"
              aria-selected={!enModoIa}
              onClick={() => alCambiarModo?.('tuyo')}
              className={cn(
                'flex shrink-0 items-center justify-center rounded-md px-3 py-2 text-[13px] font-medium transition-colors',
                !enModoIa ? 'bg-[var(--wa-lista)] text-[var(--wa-texto)] shadow-sm' : 'text-[var(--wa-muted)] hover:text-[var(--wa-texto)]',
              )}
            >
              Tus chats
            </button>
            {(agentesIa.data?.agentes ?? []).map((agente) => {
              const activo = idAgente === agente.id
              return (
                <button
                  key={agente.id}
                  type="button"
                  role="tab"
                  aria-selected={activo}
                  onClick={() => alCambiarModo?.(agente.id)}
                  className={cn(
                    'flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-[13px] font-medium transition-colors',
                    activo ? 'text-white shadow-sm' : 'text-[var(--wa-muted)] hover:text-[var(--wa-texto)]',
                  )}
                  style={activo ? { backgroundColor: agente.color || '#c026d3' } : undefined}
                >
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: activo ? '#fff' : agente.color || '#c026d3' }} />
                  {agente.nombre}
                </button>
              )
            })}
          </div>
        ) : null}

        {enModoIa ? (
          <p className="rounded-lg border px-3 py-2 text-[12px] leading-snug" style={{ borderColor: agenteElegido?.color || '#c026d3', color: agenteElegido?.color || '#86198f' }}>
            Chats que atiende {agenteElegido?.nombre || 'este asistente'} ahora. Si pasa el chat a una persona, sale de aquí.
          </p>
        ) : null}

        {enArchivados || enModoIa ? null : (
          <div className="flex items-center gap-2 overflow-x-auto" data-tour="bandejas-chat">
            {(ajustes.data?.etiquetas ?? []).map((etiqueta) => {
              const activa = filtros.id_etiqueta_cliente === etiqueta.id
              return (
                <button
                  key={etiqueta.id}
                  type="button"
                  onClick={() => setFiltros({ ...filtros, id_etiqueta_cliente: activa ? null : etiqueta.id })}
                  className={cn(
                    'flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[14px] transition-colors',
                    activa
                      ? 'border-transparent font-medium text-white'
                      : 'border-[var(--wa-chip-borde)] text-[var(--wa-icono)] hover:bg-black/[0.04]',
                  )}
                  style={activa ? { backgroundColor: etiqueta.color || '#64748b' } : undefined}
                >
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: activa ? '#fff' : etiqueta.color || '#64748b' }} />
                  {etiqueta.nombre}
                </button>
              )
            })}
            {BANDEJAS.map((opcion) => (
              <button
                key={opcion.id}
                type="button"
                onClick={() => setBandeja(opcion.id)}
                className={cn(
                  'flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-[14px] transition-colors',
                  bandeja === opcion.id
                    ? 'border-[var(--wa-chip-borde)] bg-[var(--wa-chip-activo)] font-medium text-[var(--wa-texto)]'
                    : 'border-[var(--wa-chip-borde)] text-[var(--wa-icono)] hover:bg-black/[0.04]',
                )}
              >
                {opcion.titulo}
                {insignia[opcion.id] ? <span>{insignia[opcion.id]}</span> : null}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMostrarFiltros((v) => !v)}
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full border border-[var(--wa-chip-borde)] text-[var(--wa-icono)] hover:bg-black/[0.04]',
                (mostrarFiltros || hayFiltros) && 'bg-[var(--wa-chip-activo)] text-[var(--wa-texto)]',
              )}
              aria-label="Filtros CRM"
              title="Filtros CRM: etapa, tipo y etiqueta"
            >
              <Plus className="size-4" strokeWidth={2} />
            </button>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-2" data-tour="lista-chats">
        {enArchivados ? null : (
          <button
            type="button"
            onClick={() => setBandeja('archivados')}
            className="flex h-[49px] w-full items-center gap-4 border-b border-[#f2f2f2] px-3 text-left hover:bg-[var(--wa-hover)] dark:border-[#222d34]"
          >
            <span className="flex w-[49px] justify-center text-[var(--wa-icono)]">
              <IconoArchivados className="size-5" />
            </span>
            <span className="flex-1 text-[17px] text-[var(--wa-texto)]">Archivados</span>
            {archivados ? (
              <span className="pr-3 text-[14px] font-medium text-[var(--wa-verde)]">{archivados}</span>
            ) : null}
          </button>
        )}
        {chats.isLoading ? (
          <CargandoLista />
        ) : chats.isError ? (
          <p className="p-6 text-center text-sm text-destructive">{chats.error.message}</p>
        ) : datosLista?.length ? (
          <ul>
            {datosLista.map((chat) => (
              <ItemChat
                key={chat.id}
                chat={chat}
                activo={chat.id === seleccionado}
                alElegir={() => alSeleccionar(chat)}
                alEliminado={() => alEliminarChat?.(chat.id)}
              />
            ))}
          </ul>
        ) : (
          <ListaVacia
            filtrando={busquedaDiferida.trim() !== '' || hayFiltros}
            bandeja={bandeja}
            modoIa={enModoIa}
          />
        )}
      </div>
    </aside>
  )
}

const COLORES_ETIQUETA = ['#e11d48', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#64748b']

type PropsItem = { chat: ConversacionChat; activo: boolean; alElegir: () => void; alEliminado?: () => void; detalle?: ReactNode }

export function ItemChat({ chat, activo, alElegir, alEliminado, detalle }: PropsItem) {
  const consultas = useQueryClient()
  const { puede } = usePermisos()
  const ajustes = useAjustesCrm()
  const nombre = nombreContacto(chat)
  const noLeidos = Number(chat.mensajes_no_leidos) || 0
  const espera = chat.id_estado !== 2 && chat.ultimo_mensaje_contesta === 'cliente' ? tiempoEspera(chat.ultimo_mensaje_fecha) : null
  const estado = Number(chat.ultimo_mensaje_id_estado ?? 0)
  const mio = chat.ultimo_mensaje_contesta && chat.ultimo_mensaje_contesta !== 'cliente'
  const archivado = Number(chat.archivado) === 1
  const silenciado = chatSilenciado(chat.id)
  const conIa = iaAtiende(chat)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const [nueva, setNueva] = useState('')
  const [colorNueva, setColorNueva] = useState(COLORES_ETIQUETA[0])
  const puedeArchivar = puede(PERMISO_CHAT, 'acc_actualizar')
  const puedeBorrar = puede(PERMISO_CHAT, 'acc_eliminar')
  const puedeEtiquetar = puede(PERMISO_CLIENTES, 'acc_actualizar') && Boolean(chat.id_cliente)
  const etiquetasChat = chat.etiquetas ?? []
  const { variosNumeros } = useWhatsappConectado()

  const archivar = useMutation({
    mutationFn: () => archivarChat(chat.id, !archivado),
    onSuccess: () => {
      avisoInfo(archivado ? 'Chat de vuelta en la bandeja' : 'Chat archivado')
      consultas.invalidateQueries({ queryKey: ['chats'] })
      setMenu(null)
    },
    onError: (error) => avisoError(error, 'No se pudo archivar'),
  })

  const borrar = useMutation({
    mutationFn: () => eliminarChat(chat.id),
    onSuccess: (resultado) => {
      avisoInfo(resultado.cliente_eliminado ? 'Chat, mensajes y cliente eliminados' : 'Chat y mensajes eliminados')
      consultas.invalidateQueries({ queryKey: ['chats'] })
      consultas.invalidateQueries({ queryKey: ['chats-ia'] })
      setConfirmar(false)
      setMenu(null)
      alEliminado?.()
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar'),
  })

  const etiquetar = useMutation({
    mutationFn: (ids: number[]) => actualizarClienteCrm(chat.id_cliente!, { etiquetas: ids }),
    onSuccess: () => {
      consultas.invalidateQueries({ queryKey: ['chats'] })
      consultas.invalidateQueries({ queryKey: ['chats-ia'] })
    },
    onError: (error) => avisoError(error, 'No se pudo cambiar la etiqueta'),
  })

  const crearEtiqueta = useMutation({
    mutationFn: () => guardarAjusteCrm<EtiquetaCliente>('etiquetas', { nombre: nueva.trim(), color: colorNueva }),
    onSuccess: () => {
      avisoInfo('Etiqueta creada')
      setNueva('')
      void consultas.invalidateQueries({ queryKey: ['crm', 'ajustes'] })
    },
    onError: (error) => avisoError(error, 'No se pudo crear la etiqueta'),
  })

  useEffect(() => {
    if (!menu) return
    const cerrar = () => setMenu(null)
    const otro = () => setMenu(null)
    window.addEventListener('click', cerrar)
    window.addEventListener('scroll', cerrar, true)
    window.addEventListener('resize', cerrar)
    window.addEventListener('belly-menu-chat', otro)
    return () => {
      window.removeEventListener('click', cerrar)
      window.removeEventListener('scroll', cerrar, true)
      window.removeEventListener('resize', cerrar)
      window.removeEventListener('belly-menu-chat', otro)
    }
  }, [menu])

  return (
    <li className="relative">
      <button
        type="button"
        onClick={alElegir}
        onContextMenu={(evento) => {
          evento.preventDefault()
          evento.stopPropagation()
          window.dispatchEvent(new Event('belly-menu-chat'))
          const ancho = 260
          const alto = 420
          setMenu({
            x: Math.min(evento.clientX, window.innerWidth - ancho - 8),
            y: Math.min(evento.clientY, window.innerHeight - Math.min(alto, window.innerHeight - 16) - 8),
          })
        }}
        className={cn(
          'flex h-[72px] w-full items-center gap-3 px-3 text-left transition-colors hover:bg-[var(--wa-hover)]',
          activo && 'bg-[#f0f2f5] hover:bg-[#f0f2f5] dark:bg-[var(--wa-seleccion)] dark:hover:bg-[var(--wa-seleccion)]',
        )}
      >
        <span className="relative shrink-0">
          <AvatarWa nombre={nombre} className="size-[49px]" />
          {conIa ? (
            <span
              title={nombreAsistenteChat(chat)}
              className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full bg-fuchsia-600 text-white ring-2 ring-[var(--wa-lista)]"
            >
              <Sparkles className="size-3" />
            </span>
          ) : null}
          {detalle ? <span className="absolute -right-0.5 -bottom-0.5">{detalle}</span> : null}
        </span>
        <div className="min-w-0 flex-1 border-b border-[#f2f2f2] py-[13px] pr-3 dark:border-[#222d34]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[17px] leading-[21px] font-normal text-[var(--wa-texto)]">{nombre}</span>
            <span className="flex shrink-0 items-baseline gap-1.5">
              {variosNumeros && chat.nombre_app ? (
                <span
                  title={`Entró por ${etiquetaNumero({ nombre: chat.nombre_app, telefono: chat.telefono_app ?? '' })}`}
                  className="max-w-[7.5rem] truncate rounded bg-[#f0f2f5] px-1.5 py-px text-[11px] leading-[14px] text-[#54656f] dark:bg-[#202c33] dark:text-[#aebac1]"
                >
                  {chat.nombre_app}
                </span>
              ) : null}
              <span
                className={cn(
                  'text-[12px] leading-[14px]',
                  noLeidos ? 'font-medium text-[var(--wa-badge)]' : 'text-[var(--wa-muted)]',
                )}
              >
                {fechaLista(chat.ultimo_mensaje_fecha)}
              </span>
            </span>
          </div>
          <div className="mt-[2px] flex items-center justify-between gap-2">
            <span
              className={cn(
                'flex min-w-0 items-center gap-1 truncate text-[14px] leading-[20px]',
                noLeidos ? 'font-medium text-[var(--wa-texto)]' : 'text-[var(--wa-muted)]',
              )}
            >
              {conIa ? (
                <span className="shrink-0 text-[11px] font-semibold text-fuchsia-700">{nombreAsistenteChat(chat)} ·</span>
              ) : null}
              {mio ? <IconoTick estado={estado} /> : null}
              <span className="truncate">{vistaPrevia(chat)}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              {espera ? (
                <span title={`Cliente esperando ${espera.texto}`} className={espera.claseTexto}>
                  <Clock3 className="size-[15px]" strokeWidth={2.2} />
                </span>
              ) : null}
              {chat.etapa_nombre ? (
                <span title={`Etapa: ${chat.etapa_nombre}`}>
                  <IconoEtiqueta className="size-[18px]" style={{ color: chat.etapa_color || '#8696a0' }} />
                </span>
              ) : null}
              {etiquetasChat.slice(0, 3).map((etiqueta) => (
                <span key={etiqueta.id} title={etiqueta.nombre} className="size-2.5 rounded-full" style={{ backgroundColor: etiqueta.color || '#64748b' }} />
              ))}
              {noLeidos ? (
                <span className="flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-[var(--wa-badge)] px-1.5 text-[12px] font-semibold text-white">
                  {noLeidos > 99 ? '99+' : noLeidos}
                </span>
              ) : null}
            </span>
          </div>
        </div>
      </button>
      {menu
        ? createPortal(
            <div
              className="fixed z-50 max-h-[min(70vh,28rem)] w-[260px] overflow-y-auto rounded-lg bg-white py-1.5 text-[14.5px] text-[#111b21] shadow-[0_2px_8px_rgba(11,20,26,0.18)] dark:bg-[#233138] dark:text-[#e9edef]"
              style={{ left: menu.x, top: menu.y }}
              onClick={(evento) => evento.stopPropagation()}
              onContextMenu={(evento) => evento.preventDefault()}
            >
              <OpcionMenu
                icono={<MessageCircle className="size-[18px]" />}
                onClick={() => {
                  setMenu(null)
                  alElegir()
                }}
              >
                Abrir chat
              </OpcionMenu>
              {puedeArchivar ? (
                <OpcionMenu icono={<Archive className="size-[18px]" />} onClick={() => archivar.mutate()}>
                  {archivado ? 'Desarchivar' : 'Archivar chat'}
                </OpcionMenu>
              ) : null}
              <OpcionMenu
                icono={silenciado ? <Bell className="size-[18px]" /> : <BellOff className="size-[18px]" />}
                onClick={() => {
                  const queda = alternarSilencio(chat.id)
                  avisoInfo(queda ? 'Chat silenciado' : 'Avisos activados')
                  setMenu(null)
                }}
              >
                {silenciado ? 'Activar avisos' : 'Silenciar'}
              </OpcionMenu>
              {puedeEtiquetar ? (
                <>
                  <p className="px-4 pt-2 pb-1 text-[12px] font-medium text-[#667781]">Etiquetar</p>
                  {(ajustes.data?.etiquetas ?? []).map((etiqueta) => {
                    const puesta = etiquetasChat.some((item) => item.id === etiqueta.id)
                    return (
                      <button
                        key={etiqueta.id}
                        type="button"
                        className="flex h-10 w-full items-center gap-3 px-4 text-left hover:bg-[#f5f6f6] dark:hover:bg-[#182229]"
                        onClick={() => {
                          const ids = etiquetasChat.map((item) => item.id)
                          etiquetar.mutate(puesta ? ids.filter((id) => id !== etiqueta.id) : [...ids, etiqueta.id])
                        }}
                      >
                        <span className="size-3.5 rounded-full" style={{ backgroundColor: etiqueta.color || '#64748b' }} />
                        <span className="min-w-0 flex-1 truncate">{etiqueta.nombre}</span>
                        {puesta ? <span className="text-[var(--wa-verde)]">✓</span> : null}
                      </button>
                    )
                  })}
                  <div className="px-4 py-2">
                    <input
                      value={nueva}
                      onChange={(evento) => setNueva(evento.target.value)}
                      onKeyDown={(evento) => {
                        if (evento.key === 'Enter' && nueva.trim()) crearEtiqueta.mutate()
                      }}
                      placeholder="Nueva etiqueta"
                      className="h-8 w-full rounded-md border px-2 text-[13px] outline-none"
                    />
                    <div className="mt-2 flex items-center gap-1.5">
                      {COLORES_ETIQUETA.map((color) => (
                        <button
                          key={color}
                          type="button"
                          aria-label={color}
                          onClick={() => setColorNueva(color)}
                          className="size-4 rounded-full"
                          style={{ backgroundColor: color, outline: colorNueva === color ? '2px solid #111' : undefined, outlineOffset: 1 }}
                        />
                      ))}
                      <button
                        type="button"
                        disabled={!nueva.trim() || crearEtiqueta.isPending}
                        onClick={() => crearEtiqueta.mutate()}
                        className="ml-auto text-[12px] font-medium text-[var(--wa-verde)] disabled:opacity-40"
                      >
                        Crear
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
              {puedeBorrar ? (
                <OpcionMenu
                  peligro
                  icono={<Trash2 className="size-[18px]" />}
                  onClick={() => {
                    setMenu(null)
                    setConfirmar(true)
                  }}
                >
                  Eliminar chat
                </OpcionMenu>
              ) : null}
            </div>,
            document.body,
          )
        : null}
      <Dialog open={confirmar} onOpenChange={setConfirmar}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>¿Eliminar este chat?</DialogTitle>
            <DialogDescription>
              Se borran para siempre el chat, sus mensajes y el cliente con todo lo suyo: etiquetas, citas, pedidos y otros chats de ese
              número. No se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmar(false)}>
              Cancelar
            </Button>
            <Button type="button" variant="destructive" disabled={borrar.isPending} onClick={() => borrar.mutate()}>
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  )
}

function OpcionMenu({
  icono,
  children,
  onClick,
  peligro = false,
}: {
  icono: ReactNode
  children: ReactNode
  onClick: () => void
  peligro?: boolean
}) {
  return (
    <button
      type="button"
      className={cn(
        'flex h-10 w-full items-center gap-3 px-4 text-left hover:bg-[#f5f6f6] dark:hover:bg-[#182229]',
        peligro && 'text-rose-600',
      )}
      onClick={onClick}
    >
      <span className="text-[#54656f] dark:text-[#aebac1]">{icono}</span>
      {children}
    </button>
  )
}

function IconoTick({ estado }: { estado: number }) {
  if (estado === 4) return <IconoTickDoble className="h-[11px] w-4 shrink-0 text-[#53bdeb]" />
  if (estado === 3) return <IconoTickDoble className="h-[11px] w-4 shrink-0 text-[var(--wa-muted)]" />
  if (estado <= 1) return <Clock3 className="size-3 shrink-0 text-[var(--wa-muted)]" aria-hidden />
  return <IconoTickSimple className="h-[11px] w-3 shrink-0 text-[var(--wa-muted)]" />
}

export function CargandoLista() {
  return (
    <div className="space-y-1 p-3">
      {Array.from({ length: 7 }, (_, indice) => (
        <div key={indice} className="flex items-center gap-3 py-2">
          <Skeleton className="size-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

function tiempoEspera(valor: string | null): { texto: string; claseTexto: string } | null {
  const fecha = leerFecha(valor)
  if (!fecha) return null
  const minutos = Math.max(0, Math.floor((Date.now() - fecha.getTime()) / 60_000))
  const texto =
    minutos < 1 ? 'Ahora' : minutos < 60 ? `${minutos} min` : minutos < 1440 ? `${Math.floor(minutos / 60)} h` : `${Math.floor(minutos / 1440)} d`
  const claseTexto =
    minutos < 15 ? 'text-emerald-600' : minutos < 60 ? 'text-amber-600' : 'text-rose-600'
  return { texto, claseTexto }
}

const CLASE_FILTRO =
  'h-8 w-full rounded-lg border-0 bg-white px-3 text-xs text-[var(--wa-texto)] outline-none dark:bg-[#2a3942]'

const VACIO: Record<BandejaChat, string> = {
  activos: 'Sin chats todavía',
  no_leidos: 'Todo leído',
  pendientes: 'Nada pendiente',
  archivados: 'Sin chats archivados',
  finalizados: 'Sin chats cerrados',
}

function ListaVacia({ filtrando, bandeja, modoIa }: { filtrando: boolean; bandeja: BandejaChat; modoIa?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center text-sm text-[var(--wa-muted)]">
      {modoIa ? <Sparkles className="size-5 text-fuchsia-600" /> : <MessagesSquare className="size-5" />}
      {filtrando ? 'Sin resultados' : modoIa ? 'Ningún chat lo atiende la IA ahora' : VACIO[bandeja]}
    </div>
  )
}
