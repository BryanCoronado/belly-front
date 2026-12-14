import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, BookOpen, Bot, CircleCheck, Database, LoaderCircle, MessagesSquare, Package, Plus, Settings2, Trash2, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { guardarAgenteIa, eliminarAgenteIa, leerAgenteIa, leerEstadoIa, type CampoIa, type EstadoIa, type ResumenAgenteIa } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { Campo } from '@/components/Campo'
import { ConfirmarAccion } from '@/components/ConfirmarAccion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { avisoError, avisoExito } from '@/lib/avisos'
import { cn } from '@/lib/utils'
import { BaseReferencias } from './agente-ia/BaseReferencias'
import { ChatPrueba } from './agente-ia/ChatPrueba'
import { CLAVE_IA, claveAgente, errorDeNombre } from './agente-ia/claves'
import { ConexionOpenAi } from './agente-ia/ConexionOpenAi'
import { Conocimiento } from './agente-ia/Conocimiento'
import { FormularioAgente, type SeccionAgente } from './agente-ia/FormularioAgente'

const PESTANAS = [
  { id: 'general', titulo: 'Cómo responde', icono: Settings2 },
  { id: 'catalogo', titulo: 'Catálogo', icono: Package },
  { id: 'sabe', titulo: 'Lo que sabe', icono: BookOpen },
  { id: 'probar', titulo: 'Probar', icono: MessagesSquare },
] as const

type Pestana = (typeof PESTANAS)[number]['id']

const esSeccionFormulario = (p: Pestana): p is SeccionAgente => p === 'general' || p === 'catalogo'

const MODO_CATALOGO = (agente: ResumenAgenteIa) => (agente.herramientas.activo ? 'Vende con el catálogo' : agente.usar_catalogo ? 'Conoce el catálogo' : 'Sin catálogo')

const MAX_AGENTES = 10

/** Datos que piden los asistentes con herramientas, sin repetir. */
function camposDe(agentes: ResumenAgenteIa[]): CampoIa[] {
  const campos = new Map<string, CampoIa>()
  for (const agente of agentes) {
    if (!agente.herramientas.activo) continue
    for (const campo of agente.herramientas.campos) {
      if (!campos.has(campo.clave)) campos.set(campo.clave, campo)
    }
  }
  return [...campos.values()]
}

export function AgenteIa() {
  const cliente = useQueryClient()
  const estado = useQuery({ queryKey: CLAVE_IA, queryFn: leerEstadoIa })
  const [elegido, setElegido] = useState<number | null>(null)
  const [creando, setCreando] = useState(false)
  const [vista, setVista] = useState<'asistentes' | 'base'>('asistentes')
  const [borrar, setBorrar] = useState<ResumenAgenteIa | null>(null)

  const eliminar = useMutation({
    mutationFn: (id: number) => eliminarAgenteIa(id),
    onSuccess: () => {
      avisoExito('Asistente eliminado')
      setBorrar(null)
      setElegido(null)
      void cliente.invalidateQueries({ queryKey: CLAVE_IA })
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar'),
  })

  const agentes = estado.data?.agentes ?? []
  const idActual = elegido !== null && agentes.some((a) => a.id === elegido) ? elegido : (agentes[0]?.id ?? null)
  const campos = camposDe(agentes)
  const hayBase = campos.some((c) => c.tipo === 'identificador')

  return (
    <div className="min-w-0 space-y-6">
      <CabeceraPagina
        titulo="Asistente IA"
        descripcion="Atiende solo chats nuevos que le mande el reparto. Los chats que ya tenía una persona siguen con ella: no esperes que la IA conteste ahí."
      />

      {estado.isLoading || !estado.data ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : (
        <>
          <ConexionOpenAi conexion={estado.data.conexion} llaves={estado.data.llaves ?? []} />

          {hayBase ? (
            <div className="flex w-fit gap-1 rounded-lg bg-muted p-1">
              {(
                [
                  { id: 'asistentes', titulo: 'Asistentes', icono: Bot, total: 0 },
                  { id: 'base', titulo: 'Base de referencias', icono: Database, total: estado.data.pendientes },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setVista(item.id)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                    vista === item.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <item.icono className="size-4" />
                  {item.titulo}
                  {item.total ? <span className="rounded-full bg-amber-100 px-1.5 text-xs text-amber-800 tabular-nums">{item.total} por registrar</span> : null}
                </button>
              ))}
            </div>
          ) : null}

          {hayBase && vista === 'base' ? (
            <BaseReferencias campos={campos} pendientes={estado.data.pendientes} />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-stretch gap-2">
                {agentes.map((agente) => (
                  <TarjetaAgente
                    key={agente.id}
                    agente={agente}
                    activa={agente.id === idActual}
                    conectada={estado.data.conexion.conectada}
                    alElegir={() => setElegido(agente.id)}
                    alEliminar={() => setBorrar(agente)}
                  />
                ))}
                <Button
                  variant="outline"
                  className="h-auto min-h-14 border-dashed px-4"
                  onClick={() => setCreando(true)}
                  disabled={agentes.length >= MAX_AGENTES}
                >
                  <Plus />
                  Nuevo asistente
                </Button>
              </div>
              {agentes.length >= MAX_AGENTES ? <p className="text-xs text-muted-foreground">Puedes tener hasta {MAX_AGENTES} asistentes.</p> : null}

              {idActual !== null ? (
                <DetalleAgente
                  key={idActual}
                  id={idActual}
                  estado={estado.data}
                  alEliminar={() => setElegido(null)}
                  alVerBase={hayBase ? () => setVista('base') : undefined}
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/25 bg-primary/4 p-10 text-center">
                  <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Bot className="size-6" />
                  </span>
                  <p className="font-medium">Crea el primero</p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Ponle un nombre, dile qué debe hacer y agrega datos de tu negocio. Pruébalo aquí antes de usarlo con clientes.
                  </p>
                  <Button className="mt-2" onClick={() => setCreando(true)}>
                    <Plus />
                    Nuevo asistente
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <Dialog open={creando} onOpenChange={setCreando}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo asistente</DialogTitle>
            <DialogDescription>Después podrás decirle qué hacer y qué sabe.</DialogDescription>
          </DialogHeader>
          {creando ? (
            <NuevoAgente
              otrosNombres={agentes.map((a) => a.nombre)}
              alCrear={(id) => {
                setElegido(id)
                setCreando(false)
              }}
              alCerrar={() => setCreando(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmarAccion
        abierto={borrar !== null}
        titulo={borrar ? `¿Eliminar «${borrar.nombre}»?` : '¿Eliminar este asistente?'}
        texto="Se borra el asistente y deja de recibir chats. Los chats que ya atendía quedan para que una persona los tome."
        etiqueta="Eliminar"
        cargando={eliminar.isPending}
        alCerrar={() => setBorrar(null)}
        alConfirmar={() => borrar && eliminar.mutate(borrar.id)}
      />
    </div>
  )
}

function TarjetaAgente({
  agente,
  activa,
  conectada,
  alElegir,
  alEliminar,
}: {
  agente: ResumenAgenteIa
  activa: boolean
  conectada: boolean
  alElegir: () => void
  alEliminar: () => void
}) {
  const listo = agente.activo && conectada
  const color = agente.color || '#c026d3'
  return (
    <div
      className={cn(
        'flex min-w-60 items-center gap-1 rounded-lg border bg-card pr-1 transition-colors',
        activa ? 'ring-1' : 'hover:bg-primary/6',
      )}
      style={activa ? { borderColor: color, boxShadow: `0 0 0 1px ${color}` } : undefined}
    >
      <button type="button" onClick={alElegir} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: color }}>
          <Bot className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium">{agente.nombre}</span>
            <Badge variant={listo ? 'default' : 'secondary'}>{listo ? 'Listo' : agente.activo ? 'Sin conexión' : 'Apagado'}</Badge>
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {agente.en_reparto === 'conectado' || agente.en_reparto === 'todos' ? (
              `${agente.atendidos_hoy} ${agente.atendidos_hoy === 1 ? 'chat' : 'chats'} hoy · ${MODO_CATALOGO(agente)}`
            ) : (
              <span className="text-amber-700">No recibe chats</span>
            )}
          </span>
        </span>
      </button>
      <button
        type="button"
        className="flex size-9 shrink-0 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50"
        aria-label={`Eliminar ${agente.nombre}`}
        title="Eliminar asistente"
        onClick={alEliminar}
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  )
}

function DetalleAgente({ id, estado, alEliminar, alVerBase }: { id: number; estado: EstadoIa; alEliminar: () => void; alVerBase?: () => void }) {
  const detalle = useQuery({ queryKey: claveAgente(id), queryFn: () => leerAgenteIa(id) })
  const [pestana, setPestana] = useState<Pestana>('general')

  if (detalle.isLoading || !detalle.data) {
    return <Skeleton className="h-[60vh] w-full rounded-xl" />
  }

  const resumen = estado.agentes.find((a) => a.id === id)

  return (
    <section className="superficie min-w-0">
      {resumen ? <UsoEnReparto agente={resumen} enPlan={estado.reparto_en_plan} conectada={estado.conexion.conectada} /> : null}
      <div className="-mx-1 overflow-x-auto border-b px-2 py-2">
        <div className="flex w-max gap-1 rounded-lg bg-muted p-1">
        {PESTANAS.map((item) => {
          const Icono = item.icono
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPestana(item.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                pestana === item.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icono className="size-4" />
              {item.titulo}
              {item.id === 'sabe' ? <span className="text-xs tabular-nums opacity-70">{detalle.data.conocimiento.length}</span> : null}
            </button>
          )
        })}
        </div>
      </div>
      <div className="p-4 md:p-5">
        <div className={cn(!esSeccionFormulario(pestana) && 'hidden')}>
          <FormularioAgente
            agente={detalle.data}
            modelos={estado.modelos}
            plantillas={estado.plantillas}
            llaves={estado.llaves ?? []}
            otrosNombres={estado.agentes.filter((a) => a.id !== id).map((a) => a.nombre)}
            seccion={esSeccionFormulario(pestana) ? pestana : 'general'}
            alEliminar={alEliminar}
            alVerBase={alVerBase}
          />
        </div>
        {pestana === 'sabe' ? <Conocimiento agente={detalle.data} /> : null}
        {pestana === 'probar' ? <ChatPrueba idAgente={id} conectada={estado.conexion.conectada} nombre={detalle.data.nombre} /> : null}
      </div>
    </section>
  )
}

/** Une el asistente con el Reparto de chats: si no está en un camino del reparto, nunca recibe chats. */
function UsoEnReparto({ agente, enPlan, conectada }: { agente: ResumenAgenteIa; enPlan: boolean; conectada: boolean }) {
  const recibe = agente.en_reparto === 'conectado' || agente.en_reparto === 'todos'
  const listo = recibe && agente.activo && conectada
  const texto = {
    conectado:
      'Recibe los chats nuevos que el Reparto de chats le envía. En un chat antiguo usa «Pasar a la IA» en la cabecera del chat.',
    todos: 'Atiende todos los chats nuevos. Los chats antiguos o ya abiertos siguen con quien los tenía.',
    suelto: 'Está en el Reparto de chats, pero ningún camino llega a él. Conéctalo con una flecha para que reciba chats nuevos.',
    no: enPlan
      ? 'No está en el Reparto de chats, así que no recibirá chats nuevos. Agrégalo como paso «Asistente IA».'
      : agente.activo
        ? 'Sin el reparto de chats solo atiende el primer asistente que creaste, y no es este.'
        : 'Está apagado y no recibe chats.',
  }[agente.en_reparto]
  const vaAPlanes = !enPlan
  const problema = !agente.activo ? 'Está apagado: ' : !conectada ? 'Falta conectar OpenAI: ' : ''

  return (
    <div
      className={cn(
        'flex flex-col gap-2 border-b px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between md:px-5',
        listo ? 'bg-emerald-50/60' : 'bg-amber-50/70',
      )}
    >
      <p className="flex min-w-0 items-start gap-2">
        {listo ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />}
        <span>
          <span className="font-medium">{problema && recibe ? `${problema}los chats pasan directo a una persona. ` : ''}</span>
          {texto}
        </span>
      </p>
      <Link
        to={vaAPlanes ? '/cuenta' : '/asesores?tab=reparto'}
        className="inline-flex shrink-0 items-center gap-1 font-medium text-zinc-800 hover:underline"
      >
        {vaAPlanes ? 'Ver planes' : recibe ? 'Ver reparto' : 'Ir al reparto'}
        <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

function NuevoAgente({ otrosNombres, alCrear, alCerrar }: { otrosNombres: string[]; alCrear: (id: number) => void; alCerrar: () => void }) {
  const cliente = useQueryClient()
  const [nombre, setNombre] = useState('')
  const error = nombre.trim() ? errorDeNombre(nombre, otrosNombres) : null

  const crear = useMutation({
    mutationFn: () =>
      guardarAgenteIa({
        nombre: nombre.trim(),
        activo: true,
        tono: 'amable',
        usar_catalogo: true,
        palabras_traspaso: ['asesor', 'persona', 'humano'],
        mensaje_traspaso: 'Te paso con una persona de nuestro equipo, en un momento te escribe.',
      }),
    onSuccess: (agente) => {
      cliente.setQueryData(claveAgente(agente.id), agente)
      void cliente.invalidateQueries({ queryKey: CLAVE_IA })
      void cliente.invalidateQueries({ queryKey: ['reparto'] })
      avisoExito('Asistente creado', 'Ahora cuéntale qué hacer y qué sabe de tu negocio.')
      alCrear(agente.id)
    },
    onError: (error) => avisoError(error, 'No se pudo crear'),
  })

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (!errorDeNombre(nombre, otrosNombres)) crear.mutate()
  }

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="Ej.: Sofía" error={error} required autoFocus />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={alCerrar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={crear.isPending || errorDeNombre(nombre, otrosNombres) !== null}>
          {crear.isPending ? <LoaderCircle className="animate-spin" /> : null}
          Crear asistente
        </Button>
      </div>
    </form>
  )
}
