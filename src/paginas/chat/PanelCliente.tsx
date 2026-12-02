import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  FileText,
  Images,
  LoaderCircle,
  Mail,
  MapPin,
  MessagesSquare,
  Pencil,
  Phone,
  Search,
  ShoppingBag,
  UserRound,
  Video,
  X,
} from 'lucide-react'
import {
  actualizarClienteCrm,
  cancelarCita,
  leerCitas,
  leerFichaCliente,
  leerPedidosCatalogo,
  type AjustesCrm,
  type CambiosCliente,
  type FichaCliente,
} from '@/api'
import { AgendarCitaDialog } from '../citas/AgendarCitaDialog'
import { CLAVE_CITAS, fechaCita } from '../citas/estados'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { avisoError, avisoInfo } from '@/lib/avisos'
import { urlMedia } from '@/lib/media'
import { cn } from '@/lib/utils'
import { alternarSilencio, chatSilenciado } from '@/lib/preferencias-aviso'
import { CLAVE_CRM, haceCuanto } from '../clientes/crm'
import { AvatarWa } from './iconosWa'
import { leerFecha } from './formato'
import type { MensajeChat } from '@/api'

const VENTANA_MS = 24 * 60 * 60 * 1000

const ESTADOS_CHAT: Record<number, { texto: string; color: string }> = {
  1: { texto: 'En atención', color: '#10b981' },
  2: { texto: 'Finalizado', color: '#94a3b8' },
  3: { texto: 'Sin abrir', color: '#f59e0b' },
}

const ESTADOS_PEDIDO: Record<string, { texto: string; clase: string }> = {
  nuevo: { texto: 'Nuevo', clase: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' },
  atendido: { texto: 'Atendido', clase: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' },
  cerrado: { texto: 'Cerrado', clase: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' },
}

type Props = {
  idCliente: number
  idConversacion?: number
  ajustes: AjustesCrm | undefined
  ultimoMensajeCliente: string | null
  mensajes?: MensajeChat[]
  abierto: boolean
  alCerrar: () => void
  alEditarFicha: () => void
  alBuscar?: () => void
}

/** Datos del cliente estilo WhatsApp: drawer derecho (también en desktop). */
export function PanelCliente(props: Props) {
  return (
    <Sheet open={props.abierto} onOpenChange={(abrir) => (abrir ? null : props.alCerrar())}>
      <SheetContent className="chat-wa w-full gap-0 border-l border-[var(--wa-borde)] bg-white p-0 sm:max-w-md dark:bg-[#111b21]" showCloseButton={false}>
        <SheetTitle className="sr-only">Datos del cliente</SheetTitle>
        <SheetDescription className="sr-only">Etapa, etiquetas, notas y pedidos del cliente.</SheetDescription>
        <ContenidoPanel {...props} />
      </SheetContent>
    </Sheet>
  )
}

function ContenidoPanel({
  idCliente,
  idConversacion,
  ajustes,
  ultimoMensajeCliente,
  mensajes = [],
  alCerrar,
  alEditarFicha,
  alBuscar,
}: Props) {
  const consultas = useQueryClient()
  const clave = [...CLAVE_CRM, 'ficha', idCliente]
  const ficha = useQuery({ queryKey: clave, queryFn: () => leerFichaCliente(idCliente) })
  const pedidos = useQuery({
    queryKey: ['catalogo-pedidos', 'cliente', idCliente],
    queryFn: () => leerPedidosCatalogo(idCliente),
    retry: false,
    staleTime: 30_000,
  })
  const citas = useQuery({
    queryKey: [...CLAVE_CITAS, 'cliente', idCliente],
    queryFn: () => leerCitas({ id_cliente: idCliente }),
    staleTime: 15_000,
  })
  const [agendando, setAgendando] = useState(false)

  const cancelarCitaMut = useMutation({
    mutationFn: (id: number) => cancelarCita(id),
    onSuccess: () => {
      consultas.invalidateQueries({ queryKey: CLAVE_CITAS })
    },
    onError: (error) => avisoError(error, 'No se pudo cancelar la cita'),
  })

  const guardar = useMutation({
    mutationFn: (cambios: CambiosCliente) => actualizarClienteCrm(idCliente, cambios),
    onMutate: async (cambios) => {
      await consultas.cancelQueries({ queryKey: clave })
      const previo = consultas.getQueryData<FichaCliente>(clave)
      if (previo) {
        consultas.setQueryData<FichaCliente>(clave, {
          ...previo,
          ...('id_etapa' in cambios ? { id_etapa: cambios.id_etapa ?? null } : {}),
          ...('id_tipo' in cambios ? { id_tipo: cambios.id_tipo ?? null } : {}),
          ...('notas' in cambios ? { notas: cambios.notas ?? null } : {}),
          ...(cambios.etiquetas && ajustes
            ? { etiquetas: ajustes.etiquetas.filter((e) => cambios.etiquetas!.includes(e.id)) }
            : {}),
        })
      }
      return { previo }
    },
    onError: (error, _cambios, contexto) => {
      if (contexto?.previo) consultas.setQueryData(clave, contexto.previo)
      avisoError(error, 'No se pudo guardar')
    },
    onSettled: () => {
      consultas.invalidateQueries({ queryKey: CLAVE_CRM })
      consultas.invalidateQueries({ queryKey: ['chats'] })
      consultas.invalidateQueries({ queryKey: ['supervision'] })
    },
  })

  const datos = ficha.data
  const nombre = datos?.nombre || datos?.telefono || 'Cliente'
  const telefono = datos?.telefono ? `+${String(datos.telefono).replace(/^\+/, '')}` : ''
  const [silenciado, setSilenciado] = useState(() => (idConversacion ? chatSilenciado(idConversacion) : false))
  useEffect(() => {
    setSilenciado(idConversacion ? chatSilenciado(idConversacion) : false)
  }, [idConversacion])

  function silenciar() {
    if (!idConversacion) return
    const queda = alternarSilencio(idConversacion)
    setSilenciado(queda)
    avisoInfo(queda ? 'Notificaciones silenciadas' : 'Notificaciones activadas')
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-[#111b21]">
      <div className="flex h-14 items-center gap-3 px-3">
        <button
          type="button"
          onClick={alCerrar}
          className="flex size-10 items-center justify-center rounded-full text-[var(--wa-icono)] hover:bg-black/[0.06]"
          aria-label="Cerrar"
        >
          <X className="size-6" strokeWidth={1.6} />
        </button>
        <p className="flex-1 text-[16px] text-[var(--wa-texto)]">Info. del contacto</p>
        <button
          type="button"
          onClick={alEditarFicha}
          className="flex size-10 items-center justify-center rounded-full text-[var(--wa-icono)] hover:bg-black/[0.06]"
          aria-label="Editar contacto"
        >
          <Pencil className="size-5" strokeWidth={1.6} />
        </button>
      </div>

      {!datos ? (
        <div className="space-y-3 p-4">
          <Skeleton className="mx-auto size-16 rounded-full" />
          <Skeleton className="mx-auto h-4 w-40" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <section className="px-6 pt-2 pb-5 text-center">
            <AvatarWa nombre={nombre} className="mx-auto size-32" />
            <p className="mt-3 truncate text-[22px] font-normal text-[var(--wa-texto)]">{nombre}</p>
            {telefono ? <Telefono numero={telefono} /> : null}
            <div className="mt-5 flex justify-center gap-6 sm:gap-8">
              <AccionRedonda
                icono={<Phone className="size-5" />}
                texto="Llamar"
                onClick={() => telefono && window.open(`tel:${telefono}`)}
              />
              <AccionRedonda icono={<CalendarDays className="size-5" />} texto="Cita" onClick={() => setAgendando(true)} />
              <AccionRedonda icono={<Search className="size-5" />} texto="Buscar" onClick={() => alBuscar?.()} />
            </div>
          </section>

          <AgendarCitaDialog
            abierto={agendando}
            alCerrar={() => setAgendando(false)}
            idCliente={idCliente}
            idConversacion={idConversacion}
            nombreCliente={nombre}
            ventanaAbierta={ventanaClienteAbierta(ultimoMensajeCliente ?? datos.ultimo_mensaje_cliente)}
          />

          {(citas.data?.length ?? 0) > 0 ? (
            <div className="border-t border-[#f0f2f5] px-6 py-4 dark:border-[#222d34]">
              <p className="mb-2 text-[13px] font-medium text-[var(--wa-muted)]">Citas</p>
              <ul className="space-y-2">
                {citas.data
                  ?.filter((c) => c.estado === 'programada' || c.estado === 'confirmada')
                  .slice(0, 5)
                  .map((cita) => (
                    <li key={cita.id} className="flex items-start gap-3 rounded-xl border border-[#e9edef] bg-[#f6f5f4] px-3 py-2.5 dark:border-[#222d34] dark:bg-[#202c33]">
                      <CalendarDays className="mt-0.5 size-4 shrink-0 text-[var(--wa-icono)]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium text-[var(--wa-texto)]">{cita.titulo}</p>
                        <p className="text-[12px] text-[var(--wa-muted)] tabular-nums">{fechaCita(cita.inicio_at)}</p>
                        {cita.id_recordatorio ? (
                          <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-300">Con aviso programado</p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="text-[12px] text-rose-600 hover:underline"
                        disabled={cancelarCitaMut.isPending}
                        onClick={() => cancelarCitaMut.mutate(cita.id)}
                      >
                        Cancelar
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}

          <Notas key={datos.id} inicial={datos.notas ?? ''} alGuardar={(notas) => guardar.mutateAsync({ notas })} />

          <Medios mensajes={mensajes} />

          <Ubicacion mensajes={mensajes} />

          {idConversacion ? (
            <div
              role="button"
              tabIndex={0}
              className="flex w-full items-center gap-4 border-t border-[#f0f2f5] px-6 py-4 text-left dark:border-[#222d34]"
              onClick={() => silenciar()}
              onKeyDown={(evento) => {
                if (evento.key === 'Enter' || evento.key === ' ') {
                  evento.preventDefault()
                  silenciar()
                }
              }}
            >
              <Bell className="size-5 text-[var(--wa-icono)]" />
              <span className="flex-1 text-[16px] text-[var(--wa-texto)]">Silenciar notificaciones</span>
              <Switch checked={silenciado} className="pointer-events-none" />
            </div>
          ) : null}

          <div className="space-y-3 bg-[var(--wa-panel)] p-3">
          <VentanaWhatsapp ultimoMensaje={ultimoMensajeCliente ?? datos.ultimo_mensaje_cliente} />

          {ajustes?.etapas.length ? (
            <Tarjeta titulo="Etapa del embudo">
              <div className="grid gap-1">
                {ajustes.etapas.map((etapa) => {
                  const activa = datos.id_etapa === etapa.id
                  return (
                    <button
                      key={etapa.id}
                      type="button"
                      onClick={() => !activa && guardar.mutate({ id_etapa: etapa.id })}
                      className={cn(
                        'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors',
                        activa ? 'font-medium text-white' : 'text-[var(--wa-texto)] hover:bg-black/5',
                      )}
                      style={activa ? { backgroundColor: etapa.color } : undefined}
                    >
                      <span
                        className={cn('size-2 shrink-0 rounded-full', activa && 'bg-white')}
                        style={activa ? undefined : { backgroundColor: etapa.color }}
                      />
                      <span className="min-w-0 flex-1 truncate">{etapa.nombre}</span>
                      {activa ? <Check className="size-3.5" /> : null}
                    </button>
                  )
                })}
              </div>
            </Tarjeta>
          ) : null}

          {ajustes?.tipos.length ? (
            <Tarjeta titulo="Tipo de cliente">
              <div className="flex flex-wrap gap-1.5">
                {ajustes.tipos.map((tipo) => {
                  const activo = datos.id_tipo === tipo.id
                  return (
                    <Pastilla
                      key={tipo.id}
                      color={tipo.color}
                      activa={activo}
                      onClick={() => guardar.mutate({ id_tipo: activo ? null : tipo.id })}
                    >
                      {tipo.nombre}
                    </Pastilla>
                  )
                })}
              </div>
            </Tarjeta>
          ) : null}

          {ajustes?.etiquetas.length ? (
            <Tarjeta titulo="Etiquetas">
              <div className="flex flex-wrap gap-1.5">
                {ajustes.etiquetas.map((etiqueta) => {
                  const ids = datos.etiquetas.map((e) => e.id)
                  const activa = ids.includes(etiqueta.id)
                  return (
                    <Pastilla
                      key={etiqueta.id}
                      color={etiqueta.color}
                      activa={activa}
                      onClick={() =>
                        guardar.mutate({ etiquetas: activa ? ids.filter((id) => id !== etiqueta.id) : [...ids, etiqueta.id] })
                      }
                    >
                      {etiqueta.nombre}
                    </Pastilla>
                  )
                })}
              </div>
            </Tarjeta>
          ) : null}

          {datos.correo || datos.distrito || datos.asesor_nombre ? (
            <Tarjeta titulo="Contacto">
              <ul className="grid gap-2 text-[13px]">
                {datos.correo ? <Dato icono={<Mail className="size-3.5" />} valor={datos.correo} /> : null}
                {datos.distrito ? <Dato icono={<MapPin className="size-3.5" />} valor={datos.distrito} /> : null}
                {datos.asesor_nombre ? <Dato icono={<UserRound className="size-3.5" />} valor={datos.asesor_nombre} /> : null}
              </ul>
            </Tarjeta>
          ) : null}

          {pedidos.data?.length ? (
            <Tarjeta titulo="Pedidos" icono={<ShoppingBag className="size-3.5" />} extra={`${pedidos.data.length}`}>
              <ul className="grid gap-2">
                {pedidos.data.slice(0, 5).map((pedido) => {
                  const estado = ESTADOS_PEDIDO[pedido.estado] ?? ESTADOS_PEDIDO.nuevo
                  const unidades = pedido.items.reduce((suma, item) => suma + (Number(item.cantidad) || 0), 0)
                  return (
                    <li key={pedido.id} className="rounded-lg border border-[var(--wa-borde)] px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium">#{pedido.id}</span>
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', estado.clase)}>{estado.texto}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--wa-muted)]">
                        {pedido.items.map((item) => item.nombre).join(', ') || 'Sin productos'}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-xs">
                        <span className="text-[var(--wa-muted)]">
                          {unidades} {unidades === 1 ? 'unidad' : 'unidades'} · {haceCuanto(pedido.created_at).toLowerCase()}
                        </span>
                        {pedido.total != null ? (
                          <span className="font-semibold tabular-nums">
                            {pedido.moneda === 'PEN' ? 'S/' : pedido.moneda} {Number(pedido.total).toFixed(2)}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </Tarjeta>
          ) : null}

          {datos.conversaciones.length ? (
            <Tarjeta titulo="Historial" icono={<MessagesSquare className="size-3.5" />} extra={`${datos.conversaciones.length}`}>
              <ol className="relative grid gap-3 border-l border-[var(--wa-borde)] pl-4">
                {datos.conversaciones.map((conversacion) => {
                  const estado = ESTADOS_CHAT[conversacion.id_estado] ?? { texto: '—', color: '#94a3b8' }
                  return (
                    <li key={conversacion.id} className="relative">
                      <span
                        className="absolute top-1.5 -left-[1.3rem] size-2.5 rounded-full ring-2 ring-white"
                        style={{ backgroundColor: estado.color }}
                      />
                      <Link to={`/chats?c=${conversacion.id}`} onClick={alCerrar} className="block rounded-md hover:bg-black/[0.04]">
                        <p className="text-[13px] font-medium">{estado.texto}</p>
                        <p className="text-xs text-[var(--wa-muted)]">
                          {conversacion.asesor_nombre || 'Sin asesor'} · {haceCuanto(conversacion.updated_at ?? conversacion.created_at).toLowerCase()}
                        </p>
                      </Link>
                    </li>
                  )
                })}
              </ol>
            </Tarjeta>
          ) : null}
          </div>
        </div>
      )}
    </div>
  )
}

function Tarjeta({ titulo, icono, extra, children }: { titulo: string; icono?: ReactNode; extra?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-white p-3.5 shadow-sm">
      <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[var(--wa-muted)] uppercase">
        {icono}
        <span className="flex-1">{titulo}</span>
        {extra ? <span className="rounded-full bg-[var(--wa-panel)] px-1.5 text-[10px] normal-case">{extra}</span> : null}
      </div>
      {children}
    </section>
  )
}

function Pastilla({ color, activa, onClick, children }: { color: string; activa: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all',
        activa ? 'border-transparent text-white shadow-sm' : 'border-[var(--wa-borde)] text-[var(--wa-texto)] hover:bg-black/5',
      )}
      style={activa ? { backgroundColor: color } : undefined}
    >
      {activa ? <Check className="size-3" /> : <span className="size-2 rounded-full" style={{ backgroundColor: color }} />}
      {children}
    </button>
  )
}

function Dato({ icono, valor }: { icono: ReactNode; valor: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--wa-panel)] text-[var(--wa-muted)]">{icono}</span>
      <span className="min-w-0 truncate">{valor}</span>
    </li>
  )
}

function Telefono({ numero }: { numero: string }) {
  const [copiado, setCopiado] = useState(false)
  const texto = `+${String(numero).replace(/^\+/, '')}`
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto)
          setCopiado(true)
          window.setTimeout(() => setCopiado(false), 1500)
        } catch {
          avisoError(new Error('Tu navegador no dejó copiar.'), 'No se pudo copiar')
        }
      }}
      className="mx-auto mt-0.5 inline-flex items-center gap-1 rounded px-1.5 text-[13px] text-[var(--wa-muted)] tabular-nums hover:text-[var(--wa-texto)]"
      title="Copiar número"
    >
      {texto}
      {copiado ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
    </button>
  )
}

function ventanaClienteAbierta(ultimoMensaje: string | null | undefined): boolean {
  const fecha = leerFecha(ultimoMensaje ?? null)
  if (!fecha) return false
  return Date.now() - fecha.getTime() < VENTANA_MS
}

function VentanaWhatsapp({ ultimoMensaje }: { ultimoMensaje: string | null }) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const reloj = window.setInterval(() => setAhora(Date.now()), 60_000)
    return () => window.clearInterval(reloj)
  }, [])

  const fecha = leerFecha(ultimoMensaje)
  const restante = fecha ? VENTANA_MS - (ahora - fecha.getTime()) : 0
  const abierta = restante > 0
  const porcentaje = abierta ? Math.max(2, Math.round((restante / VENTANA_MS) * 100)) : 0
  const horas = Math.floor(restante / 3_600_000)
  const minutos = Math.floor((restante % 3_600_000) / 60_000)
  const poco = abierta && restante < 3 * 3_600_000

  return (
    <section className="rounded-xl bg-white p-3.5 shadow-sm">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex size-8 items-center justify-center rounded-full',
            abierta ? (poco ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700') : 'bg-slate-100 text-slate-500',
          )}
        >
          <Clock3 className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium">{abierta ? 'Puedes escribir libre' : 'Solo plantillas'}</p>
          <p className="text-xs text-[var(--wa-muted)]">
            {abierta
              ? `Quedan ${horas > 0 ? `${horas} h ` : ''}${minutos} min de las 24 h de WhatsApp`
              : 'Pasaron más de 24 h desde su último mensaje'}
          </p>
        </div>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--wa-panel)]">
        <div
          className={cn('h-full rounded-full transition-[width] duration-700', poco ? 'bg-amber-500' : 'bg-emerald-500')}
          style={{ width: `${porcentaje}%` }}
        />
      </div>
    </section>
  )
}

function Notas({ inicial, alGuardar }: { inicial: string; alGuardar: (notas: string) => Promise<unknown> }) {
  const [texto, setTexto] = useState(inicial)
  const [editando, setEditando] = useState(false)
  const [estado, setEstado] = useState<'quieto' | 'guardando' | 'guardado'>('quieto')
  const ultimo = useRef(inicial)

  async function guardar() {
    const limpio = texto.trim()
    if (limpio === ultimo.current.trim()) return
    setEstado('guardando')
    try {
      await alGuardar(limpio)
      ultimo.current = limpio
      setEstado('guardado')
      window.setTimeout(() => setEstado('quieto'), 1800)
    } catch {
      setEstado('quieto')
    }
  }

  return (
    <div className="border-t border-[#f0f2f5] px-6 py-4 dark:border-[#222d34]">
      {editando ? (
        <textarea
          autoFocus
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={() => {
            void guardar()
            setEditando(false)
          }}
          maxLength={5000}
          rows={3}
          placeholder="Añade notas sobre tu cliente"
          className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-[var(--wa-muted)]"
        />
      ) : (
        <button type="button" onClick={() => window.setTimeout(() => setEditando(true), 0)} className="flex w-full items-start gap-3 text-left">
          <span className={cn('min-w-0 flex-1 text-[15px] whitespace-pre-wrap', !texto.trim() && 'text-[var(--wa-muted)]')}>
            {texto.trim() || 'Añade notas sobre tu cliente'}
          </span>
          <Pencil className="mt-0.5 size-4 shrink-0 text-[var(--wa-icono)]" />
        </button>
      )}
      {estado !== 'quieto' ? (
        <p className="mt-1 flex items-center gap-1 text-[11px] text-[var(--wa-muted)]">
          {estado === 'guardando' ? (
            <>
              <LoaderCircle className="size-3 animate-spin" /> Guardando…
            </>
          ) : (
            <>
              <Check className="size-3 text-emerald-600" /> Guardado
            </>
          )}
        </p>
      ) : null}
    </div>
  )
}

function AccionRedonda({ icono, texto, onClick }: { icono: ReactNode; texto: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-16 flex-col items-center gap-1.5 text-[var(--wa-icono)]">
      <span className="flex size-11 items-center justify-center rounded-full bg-[#f6f5f4] dark:bg-[#202c33]">{icono}</span>
      <span className="text-[12px] text-[var(--wa-muted)]">{texto}</span>
    </button>
  )
}

function esVisual(tipo: string | null) {
  return tipo === 'image' || tipo === 'sticker' || tipo === 'video'
}

function Ubicacion({ mensajes }: { mensajes: MensajeChat[] }) {
  const ultima = [...mensajes].reverse().find((mensaje) => mensaje.media_type === 'location' && mensaje.media_url)
  if (!ultima?.media_url) return null
  const texto = (ultima.mensaje ?? '')
    .replace(/^Ubicación recibida:?\s*/i, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim()
  return (
    <a
      href={ultima.media_url}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-4 border-t border-[#f0f2f5] px-6 py-4 text-[15px] text-[var(--wa-texto)] hover:bg-black/[0.03] dark:border-[#222d34]"
    >
      <MapPin className="size-5 shrink-0 text-[var(--wa-icono)]" />
      <span className="min-w-0 flex-1 truncate">{texto || 'Ubicación compartida'}</span>
    </a>
  )
}

function enlacesDelChat(mensajes: MensajeChat[]): string[] {
  const vistos = new Set<string>()
  const salida: string[] = []
  for (const mensaje of mensajes) {
    const propio = urlMedia(mensaje.media_url)
    for (const coincidencia of (mensaje.mensaje ?? '').matchAll(/https?:\/\/[^\s<>"']+/g)) {
      const url = coincidencia[0].replace(/[),.;!?]+$/g, '')
      if (!url || url === propio || url === mensaje.media_url || vistos.has(url)) continue
      vistos.add(url)
      salida.push(url)
    }
  }
  return salida
}

function Medios({ mensajes }: { mensajes: MensajeChat[] }) {
  const [abierto, setAbierto] = useState(false)
  const [grande, setGrande] = useState<{ url: string; tipo: string | null } | null>(null)
  const archivos = mensajes.filter((m) => m.media_url && m.media_type && m.media_type !== 'location')
  const enlaces = enlacesDelChat(mensajes)
  const total = archivos.length + enlaces.length
  const recientes = [...archivos].reverse().slice(0, 6)
  const visuales = archivos.filter((m) => esVisual(m.media_type))
  const documentos = archivos.filter((m) => !esVisual(m.media_type))

  return (
    <section className="mx-4 mb-1 overflow-hidden rounded-xl bg-[#f6f5f4] dark:bg-[#202c33]">
      <button type="button" onClick={() => setAbierto((valor) => !valor)} className="flex w-full items-center gap-4 px-4 py-3.5 text-left">
        <Images className="size-5 text-[var(--wa-icono)]" />
        <span className="flex-1 text-[15px] text-[var(--wa-texto)]">Archivos, enlaces y documentos</span>
        <span className="text-[15px] text-[var(--wa-muted)]">{total}</span>
      </button>
      {recientes.length ? (
        <div className="flex gap-1.5 overflow-x-auto px-3 pb-3">
          {recientes.map((mensaje) => (
            <Miniatura
              key={mensaje.id}
              mensaje={mensaje}
              onClick={() => {
                const url = urlMedia(mensaje.media_url)
                if (esVisual(mensaje.media_type)) setGrande({ url, tipo: mensaje.media_type })
                else window.open(url, '_blank', 'noopener')
              }}
            />
          ))}
        </div>
      ) : null}
      {abierto ? (
        <div className="border-t border-black/5 px-3 py-3 dark:border-white/10">
          {total === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--wa-muted)]">Todavía no hay archivos en este chat</p>
          ) : (
            <div className="grid gap-3">
              {visuales.length ? (
                <div className="grid grid-cols-3 gap-1">
                  {visuales.map((mensaje) => (
                    <Miniatura
                      key={mensaje.id}
                      mensaje={mensaje}
                      grande
                      onClick={() => setGrande({ url: urlMedia(mensaje.media_url), tipo: mensaje.media_type })}
                    />
                  ))}
                </div>
              ) : null}
              {documentos.length ? (
                <ul className="grid gap-1">
                  {documentos.map((mensaje) => (
                    <li key={mensaje.id}>
                      <a
                        href={urlMedia(mensaje.media_url)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 rounded-lg px-2 py-2 text-[13px] hover:bg-black/5"
                      >
                        <FileText className="size-4 shrink-0 text-[var(--wa-icono)]" />
                        <span className="min-w-0 flex-1 truncate">{nombreArchivo(mensaje.media_url, mensaje.media_type)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
              {enlaces.length ? (
                <ul className="grid gap-1">
                  {enlaces.map((enlace, indice) => (
                    <li key={`${enlace}-${indice}`}>
                      <a href={enlace} target="_blank" rel="noreferrer" className="block truncate rounded-lg px-2 py-1.5 text-[13px] text-[#027eb5] hover:bg-black/5">
                        {enlace}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
      {grande
        ? createPortal(
            <button
              type="button"
              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-6"
              onClick={() => setGrande(null)}
              aria-label="Cerrar archivo"
            >
              {grande.tipo === 'video' ? (
                <video src={grande.url} controls autoPlay className="max-h-full max-w-full rounded-lg" onClick={(evento) => evento.stopPropagation()} />
              ) : (
                <img src={grande.url} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
              )}
            </button>,
            document.body,
          )
        : null}
    </section>
  )
}

function Miniatura({ mensaje, onClick, grande = false }: { mensaje: MensajeChat; onClick: () => void; grande?: boolean }) {
  const url = urlMedia(mensaje.media_url)
  const clase = grande ? 'aspect-square w-full' : 'size-24 shrink-0'
  if (mensaje.media_type === 'video') {
    return (
      <button type="button" onClick={onClick} className={cn('relative overflow-hidden rounded-md bg-black/80', clase)}>
        <video src={url} muted className="size-full object-cover" />
        <Video className="absolute top-1/2 left-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-white" />
      </button>
    )
  }
  if (mensaje.media_type === 'image' || mensaje.media_type === 'sticker') {
    return (
      <button type="button" onClick={onClick} className={cn('overflow-hidden rounded-md bg-black/5', clase)}>
        <img src={url} alt="" className="size-full object-cover" />
      </button>
    )
  }
  return (
    <button type="button" onClick={onClick} className={cn('flex flex-col items-center justify-center gap-1 rounded-md bg-white text-[11px] text-[var(--wa-muted)] dark:bg-[#111b21]', clase)}>
      <FileText className="size-5" />
      <span className="max-w-full truncate px-1">{nombreArchivo(mensaje.media_url, mensaje.media_type)}</span>
    </button>
  )
}

function nombreArchivo(url: string | null, tipo: string | null) {
  const limpio = (url ?? '').split('?')[0]
  const nombre = limpio.split('/').pop()
  if (nombre && nombre.includes('.')) return decodeURIComponent(nombre)
  if (tipo === 'audio') return 'Audio'
  if (tipo === 'document') return 'Documento'
  return 'Archivo'
}
