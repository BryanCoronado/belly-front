import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, Check, Clock, ClipboardList, Copy, LoaderCircle, MessagesSquare, Plus, Sparkles, Trash2, Workflow } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import {
  cambiarEstadoFlujo,
  crearFlujo,
  duplicarFlujo,
  eliminarFlujo,
  leerPlantillasFlujo,
  listarFlujos,
  usarPlantillaFlujo,
  type ResumenFlujo,
} from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { Campo } from '@/components/Campo'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { avisoError, avisoExito } from '@/lib/avisos'
import { useModoAhorro } from '@/lib/modo-ahorro'
import { cn } from '@/lib/utils'
import { TOPE_AHORRO } from './tipos'

const EN_BLANCO = 'blanco'

const CLAVE = ['flujos']

export function Flujos() {
  const [creando, setCreando] = useState(false)
  const { ahorro } = useModoAhorro()
  const flujos = useQuery({ queryKey: CLAVE, queryFn: listarFlujos })
  const lista = flujos.data ?? []

  return (
    <div className="space-y-6">
      <CabeceraPagina
        titulo="Respuestas automáticas"
        descripcion={
          ahorro
            ? 'Modo ahorro: un formulario o botones y pasar a un asesor. Un flujo de más de 2 mensajes pide confirmación para activarse.'
            : 'Arma un asistente que conteste solo por WhatsApp con botones y mensajes que tú escribes.'
        }
        acciones={
          <>
            <Link to="/automatizacion/registros" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              <ClipboardList />
              Registros
            </Link>
            <Button size="lg" onClick={() => setCreando(true)}>
              <Plus />
              Nuevo flujo
            </Button>
          </>
        }
      />

      {flujos.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <Vacio alCrear={() => setCreando(true)} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {lista.map((flujo) => (
            <Tarjeta key={flujo.id} flujo={flujo} />
          ))}
        </div>
      )}

      <DialogoNuevo abierto={creando} alCerrar={() => setCreando(false)} />
    </div>
  )
}

function Vacio({ alCrear }: { alCrear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-emerald-300 bg-gradient-to-b from-emerald-50 to-white px-6 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
        <Bot className="size-7" />
      </div>
      <div className="max-w-md space-y-1.5">
        <p className="text-lg font-semibold">Aún no tienes ningún flujo</p>
        <p className="text-sm text-muted-foreground">
          Un flujo es una conversación que tú diseñas: saluda, ofrece botones, pide datos y, cuando haga falta, pasa al cliente con un asesor.
          Sin inteligencia artificial: responde exactamente lo que escribas.
        </p>
      </div>
      <Button size="lg" onClick={alCrear}>
        <Plus />
        Crear mi primer flujo
      </Button>
    </div>
  )
}

/** Cuántas conversaciones atendió el flujo y en qué terminaron. */
function Estadisticas({ datos }: { datos: ResumenFlujo['estadisticas'] }) {
  const aAsesor = Math.round((datos.derivadas / datos.total) * 100)

  return (
    <div className="space-y-1.5 rounded-lg bg-zinc-50 p-2.5">
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted-foreground">
          <b className="text-sm text-foreground">{datos.total}</b> {datos.total === 1 ? 'conversación atendida' : 'conversaciones atendidas'}
        </span>
        <span className="font-medium text-fuchsia-700">{aAsesor}% pasó a un asesor</span>
      </div>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-zinc-200" aria-hidden>
        <div className="bg-fuchsia-400" style={{ width: `${aAsesor}%` }} />
      </div>
    </div>
  )
}

function Tarjeta({ flujo }: { flujo: ResumenFlujo }) {
  const consultas = useQueryClient()
  const navegar = useNavigate()
  const [confirmando, setConfirmando] = useState(false)
  const [confirmarCaro, setConfirmarCaro] = useState(false)
  const { ahorro } = useModoAhorro()
  const refrescar = () => consultas.invalidateQueries({ queryKey: CLAVE })
  const mensajes = flujo.mensajes ?? flujo.pasos
  const largo = ahorro && mensajes > TOPE_AHORRO

  const alternar = useMutation({
    mutationFn: ({ activo, forzar }: { activo: boolean; forzar?: boolean }) => cambiarEstadoFlujo(flujo.id, activo, forzar),
    onSuccess: (nuevo) => {
      setConfirmarCaro(false)
      void refrescar()
      avisoExito(nuevo.activo ? 'Flujo activado' : 'Flujo pausado')
    },
    onError: (error) => avisoError(error, 'No se pudo cambiar el estado'),
  })
  const duplicar = useMutation({
    mutationFn: () => duplicarFlujo(flujo.id),
    onSuccess: (copia) => {
      void refrescar()
      avisoExito('Flujo duplicado')
      navegar(`/automatizacion/${copia.id}`)
    },
    onError: (error) => avisoError(error, 'No se pudo duplicar'),
  })
  const eliminar = useMutation({
    mutationFn: () => eliminarFlujo(flujo.id),
    onSuccess: () => {
      setConfirmando(false)
      void refrescar()
      avisoExito('Flujo eliminado')
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar'),
  })

  return (
    <div className="superficie group flex flex-col overflow-hidden transition-colors hover:border-primary/35">
      <div className={cn('h-1.5', flujo.activo ? 'bg-primary' : 'bg-border')} />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-xl',
              flujo.activo ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground',
            )}
          >
            <Workflow className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <Link to={`/automatizacion/${flujo.id}`} className="block truncate font-semibold hover:text-primary">
              {flujo.nombre}
            </Link>
            <p className="line-clamp-2 min-h-8 text-xs text-muted-foreground">{flujo.descripcion || 'Sin descripción'}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          <span className="rounded-full bg-emerald-50 px-2 py-1 font-medium text-emerald-700">Desde Reparto de chats</span>
          <span className="rounded-full bg-zinc-100 px-2 py-1 font-medium text-zinc-600">{flujo.pasos} pasos</span>
          {ahorro ? (
            <span className={cn('rounded-full px-2 py-1 font-medium', largo ? 'bg-rose-50 text-rose-700' : 'bg-primary/10 text-primary')}>
              ~{mensajes} {mensajes === 1 ? 'mensaje' : 'mensajes'}
            </span>
          ) : null}
          {flujo.conversaciones_activas > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-1 font-medium text-sky-700">
              <MessagesSquare className="size-3" />
              {flujo.conversaciones_activas} en curso
            </span>
          ) : null}
        </div>

        {flujo.estadisticas.total > 0 ? <Estadisticas datos={flujo.estadisticas} /> : null}

        <div className="mt-auto flex items-center justify-between gap-2 border-t pt-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <Switch
              checked={flujo.activo}
              onCheckedChange={(v) => {
                if (v && largo) {
                  setConfirmarCaro(true)
                  return
                }
                alternar.mutate({ activo: v })
              }}
              disabled={alternar.isPending}
              className="data-checked:bg-emerald-500"
            />
            <span className={flujo.activo ? 'text-primary' : 'text-muted-foreground'}>{flujo.activo ? 'Activo' : 'Pausado'}</span>
          </label>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => duplicar.mutate()} disabled={duplicar.isPending} aria-label="Duplicar" title="Duplicar">
              {duplicar.isPending ? <LoaderCircle className="animate-spin" /> : <Copy />}
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setConfirmando(true)} aria-label="Eliminar" title="Eliminar" className="text-muted-foreground hover:text-destructive">
              <Trash2 />
            </Button>
            <Link to={`/automatizacion/${flujo.id}`} className={buttonVariants({ variant: 'outline' })}>
              Editar
            </Link>
          </div>
        </div>
      </div>

      <Dialog open={confirmarCaro} onOpenChange={(abrir) => !alternar.isPending && setConfirmarCaro(abrir)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Este flujo habla de más</DialogTitle>
            <DialogDescription>
              Manda unos {mensajes} mensajes. En modo ahorro conviene {TOPE_AHORRO}. Si lo prendés igual, cada envío come el
              cupo de WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmarCaro(false)} disabled={alternar.isPending}>
              Cancelar
            </Button>
            <Button onClick={() => alternar.mutate({ activo: true, forzar: true })} disabled={alternar.isPending}>
              {alternar.isPending ? <LoaderCircle className="animate-spin" /> : null}
              Activarlo igual
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmando} onOpenChange={setConfirmando}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar «{flujo.nombre}»?</DialogTitle>
            <DialogDescription>
              Dejará de responder y se cerrarán las conversaciones que tenga en curso. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmando(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={() => eliminar.mutate()} disabled={eliminar.isPending}>
              {eliminar.isPending ? <LoaderCircle className="animate-spin" /> : null}
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function DialogoNuevo({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const consultas = useQueryClient()
  const navegar = useNavigate()
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [plantilla, setPlantilla] = useState(EN_BLANCO)
  const [categoria, setCategoria] = useState('todas')
  const libreria = useQuery({ queryKey: ['flujos', 'plantillas'], queryFn: leerPlantillasFlujo, enabled: abierto, staleTime: 300_000 })
  const plantillas = libreria.data?.plantillas ?? []
  const visibles = categoria === 'todas' ? plantillas : plantillas.filter((p) => p.categoria === categoria)
  const elegida = plantillas.find((p) => p.clave === plantilla)

  const crear = useMutation({
    mutationFn: () =>
      plantilla === EN_BLANCO ? crearFlujo(nombre.trim(), descripcion.trim()) : usarPlantillaFlujo(plantilla, nombre.trim()),
    onSuccess: (nuevo) => {
      void consultas.invalidateQueries({ queryKey: CLAVE })
      alCerrar()
      setNombre('')
      setDescripcion('')
      setPlantilla(EN_BLANCO)
      navegar(`/automatizacion/${nuevo.id}`)
    },
    onError: (error) => avisoError(error, 'No se pudo crear el flujo'),
  })

  const nombreValido = nombre.trim().length >= 2 || (plantilla !== EN_BLANCO && nombre.trim() === '')

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (nombreValido) {
      crear.mutate()
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => (v ? undefined : alCerrar())}>
      <DialogContent className="sm:max-w-2xl">
        <form onSubmit={enviar} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Nuevo flujo</DialogTitle>
            <DialogDescription>
              Elige una plantilla de la librería o empieza de cero. Se crea apagado para que cambies los textos antes de encenderlo.
            </DialogDescription>
          </DialogHeader>

          <Campo
            etiqueta="Nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder={elegida?.nombre ?? 'Ej: Bienvenida'}
            maxLength={120}
            autoFocus
          />
          {plantilla === EN_BLANCO ? (
            <Campo
              etiqueta="Descripción"
              opcional
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Para qué sirve este flujo"
              maxLength={255}
            />
          ) : null}

          <div className="grid gap-2">
            <p className="text-sm font-medium">Librería de plantillas</p>
            <div className="flex flex-wrap gap-1.5">
              {[['todas', 'Todas'] as const, ...Object.entries(libreria.data?.categorias ?? {})].map(([clave, etiqueta]) => (
                <button
                  key={clave}
                  type="button"
                  onClick={() => setCategoria(clave)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    categoria === clave ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted/60',
                  )}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
            <div className="grid max-h-[46vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              <OpcionPlantilla
                elegido={plantilla === EN_BLANCO}
                titulo="Empezar de cero"
                descripcion="Un saludo sencillo para que lo armes a tu manera."
                alElegir={() => setPlantilla(EN_BLANCO)}
              />
              {libreria.isPending
                ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-lg" />)
                : visibles.map((p) => (
                    <OpcionPlantilla
                      key={p.clave}
                      elegido={p.clave === plantilla}
                      titulo={p.nombre}
                      descripcion={p.descripcion}
                      alElegir={() => setPlantilla(p.clave)}
                      etiquetas={
                        <>
                          <span className="rounded-full bg-zinc-100 px-1.5 py-0.5">~{p.mensajes} mensajes</span>
                          {p.usa_ia ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-1.5 py-0.5 text-purple-700">
                              <Sparkles className="size-3" /> Usa IA
                            </span>
                          ) : null}
                          {p.usa_turnos ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-1.5 py-0.5 text-teal-700">
                              <Clock className="size-3" /> Usa turnos
                            </span>
                          ) : null}
                        </>
                      }
                    />
                  ))}
            </div>
            {libreria.isError ? <p className="text-xs text-rose-600">No se pudo cargar la librería. Puedes empezar de cero.</p> : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={alCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={crear.isPending || !nombreValido}>
              {crear.isPending ? <LoaderCircle className="animate-spin" /> : null}
              Crear y abrir
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function OpcionPlantilla({
  elegido,
  titulo,
  descripcion,
  etiquetas,
  alElegir,
}: {
  elegido: boolean
  titulo: string
  descripcion: string
  etiquetas?: ReactNode
  alElegir: () => void
}) {
  return (
    <button
      type="button"
      onClick={alElegir}
      className={cn(
        'flex items-start gap-3 rounded-lg border p-3 text-left transition-colors',
        elegido ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'hover:bg-muted/60',
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
          elegido ? 'border-emerald-500 bg-emerald-500 text-white' : 'bg-white',
        )}
      >
        {elegido ? <Check className="size-3" /> : null}
      </span>
      <span className="grid gap-1">
        <span className="block text-sm font-medium">{titulo}</span>
        <span className="block text-xs text-muted-foreground">{descripcion}</span>
        {etiquetas ? <span className="flex flex-wrap gap-1 text-[11px] font-medium text-zinc-600">{etiquetas}</span> : null}
      </span>
    </button>
  )
}
