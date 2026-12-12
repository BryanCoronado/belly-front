import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { eliminarPlan, guardarPlan, listarPlanes, verPreciosPlan, type ModulosPlan, type PlanBelly } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { Campo } from '@/components/Campo'
import { TarjetaPlan } from '@/components/TarjetaPlan'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { avisoError, avisoExito } from '@/lib/avisos'
import { dinero } from '@/lib/adicionales'
import { MODULOS, REQUIERE, conDependencias } from '@/lib/modulosPlan'
import { cn } from '@/lib/utils'
import { PAISES_TELEFONO } from '@/lib/paises'
import { AdicionalesOperador } from './AdicionalesOperador'

const CLAVE = ['operador-planes']
const INCLUYE_BASE = [
  'Tienda con banners, carrito y QR',
  'Todo el equipo en la misma bandeja de WhatsApp',
  'Citas y recordatorios para no perder clientes',
  'Flujos que responden cuando tú no estás',
  'Clientes ordenados, sin chats perdidos',
]

const VACIO: Partial<PlanBelly> = {
  nombre: '',
  clave: '',
  descripcion: '',
  precio_mensual: 0,
  moneda: 'PEN',
  max_conversaciones: 0,
  max_equipos: 0,
  max_personas_equipo: 0,
  max_personas: 0,
  max_flujos: 0,
  max_envios: 0,
  max_numeros: 1,
  max_plantillas: 0,
  max_productos: 0,
  max_familias: 0,
  max_respuestas: 0,
  dias_prueba: 6,
  incluye_agente_ia: false,
  modulos: {
    catalogo: true,
    citas: true,
    recordatorios: true,
    lista_negra: true,
    app: true,
    reparto: false,
    supervision: false,
    envios: false,
    dashboard: false,
    ia: false,
  },
  colaborador: false,
  incluye: INCLUYE_BASE,
  activo: true,
}
export function PlanesOperador() {
  const cliente = useQueryClient()
  const [pais, setPais] = useState('51')
  const consulta = useQuery({
    queryKey: [...CLAVE, pais],
    queryFn: () => listarPlanes(pais),
    placeholderData: (anterior) => anterior,
  })
  const [edicion, setEdicion] = useState<Partial<PlanBelly> | null>(null)
  const [textoIncluye, setTextoIncluye] = useState('')

  const abrir = (plan?: PlanBelly) => {
    const base = plan ?? { ...VACIO }
    setEdicion(base)
    setTextoIncluye((base.incluye ?? INCLUYE_BASE).join('\n'))
  }

  const guardar = useMutation({
    mutationFn: () =>
      guardarPlan(
        {
          ...edicion,
          incluye: textoIncluye
            .split('\n')
            .map((linea) => linea.trim())
            .filter((linea) => linea !== ''),
        },
        edicion?.id,
      ),
    onSuccess: () => {
      avisoExito(edicion?.id ? 'Plan actualizado' : 'Plan creado')
      setEdicion(null)
      void cliente.invalidateQueries({ queryKey: CLAVE })
      void cliente.invalidateQueries({ queryKey: ['operador-empresas'] })
    },
    onError: (error) => avisoError(error, 'No se pudo guardar'),
  })

  const borrar = useMutation({
    mutationFn: eliminarPlan,
    onSuccess: () => {
      avisoExito('Plan eliminado')
      void cliente.invalidateQueries({ queryKey: CLAVE })
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar'),
  })

  const planes = consulta.data ?? []

  return (
    <div className="space-y-6">
      <CabeceraPagina
        titulo="Planes"
        descripcion={`El país cambia la moneda de las tarjetas, para ver el precio como lo ve esa empresa. Lo que guardas sigue en la moneda base del plan.`}
        acciones={
          <>
            <label className="grid gap-1 text-xs text-muted-foreground">
              País
              <select
                className="h-9 min-w-44 rounded-md border bg-background px-2 text-sm text-foreground"
                value={pais}
                onChange={(evento) => setPais(evento.target.value)}
              >
                {PAISES_TELEFONO.map((item) => (
                  <option key={item.codigo} value={item.codigo}>
                    {item.bandera} {item.nombre}
                  </option>
                ))}
              </select>
            </label>
            <Button onClick={() => abrir()}>
              <Plus />
              Nuevo plan
            </Button>
          </>
        }
      />

      {consulta.isFetching && !consulta.isPending ? <p className="text-xs text-muted-foreground">Actualizando precios…</p> : null}

      {consulta.isPending ? (
        <p className="text-sm text-muted-foreground">Cargando planes…</p>
      ) : planes.length === 0 ? (
        <p className="superficie p-6 text-sm text-muted-foreground">Aún no hay planes. Crea el primero.</p>
      ) : (
        <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-4">
          {planes.map((plan, indice) => (
            <TarjetaPlan
              key={plan.id}
              plan={plan}
              indice={indice}
              mostrarCupos
              acciones={
                <>
                  <Button size="sm" className="flex-1" variant="outline" onClick={() => abrir(plan)}>
                    Editar
                  </Button>
                  <Button size="sm" variant="ghost" disabled={borrar.isPending} onClick={() => borrar.mutate(plan.id)}>
                    Borrar
                  </Button>
                </>
              }
            />
          ))}
        </div>
      )}

      <AdicionalesOperador pais={pais} />

      <Dialog open={edicion !== null} onOpenChange={(abierto) => !abierto && setEdicion(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{edicion?.id ? 'Editar plan' : 'Nuevo plan'}</DialogTitle>
          </DialogHeader>
          {edicion ? (
            <form
              className="grid gap-3"
              onSubmit={(evento) => {
                evento.preventDefault()
                guardar.mutate()
              }}
            >
              <Campo
                etiqueta="Nombre"
                value={edicion.nombre ?? ''}
                onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value, clave: edicion.id ? edicion.clave : e.target.value })}
                required
              />
              <Campo etiqueta="Descripción" value={edicion.descripcion ?? ''} onChange={(e) => setEdicion({ ...edicion, descripcion: e.target.value })} />
              <div className={cn('grid grid-cols-2 gap-3', edicion.colaborador && 'hidden')}>
                <Campo
                  etiqueta="Precio al mes"
                  type="number"
                  min={0}
                  step="0.01"
                  value={edicion.precio_mensual ?? 0}
                  onChange={(e) => setEdicion({ ...edicion, precio_mensual: Number(e.target.value) })}
                />
                <Campo
                  etiqueta="Moneda base"
                  value={edicion.moneda ?? 'PEN'}
                  onChange={(e) => setEdicion({ ...edicion, moneda: e.target.value.toUpperCase() })}
                />
              </div>
              <label className="flex items-start justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/60 p-3 text-sm">
                <span>
                  <span className="block font-medium">Plan colaborador</span>
                  <span className="block text-xs text-muted-foreground">
                    Todo incluido, sin topes y sin cobro (tampoco cobra adicionales). No aparece en Membresía ni al registrarse: solo lo asignas tú desde
                    Empresas.
                  </span>
                </span>
                <Switch checked={Boolean(edicion.colaborador)} onCheckedChange={(v) => setEdicion({ ...edicion, colaborador: v })} />
              </label>
              {edicion.colaborador ? null : <VistaPrecios monto={Number(edicion.precio_mensual ?? 0)} moneda={edicion.moneda || 'PEN'} />}
              <fieldset disabled={Boolean(edicion.colaborador)} className={cn('grid gap-3', edicion.colaborador && 'hidden')}>
                <Campo
                  etiqueta="Días de prueba"
                  type="number"
                  min={0}
                  value={edicion.dias_prueba ?? 6}
                  onChange={(e) => setEdicion({ ...edicion, dias_prueba: Number(e.target.value) })}
                  ayuda="Días gratis desde el día en que se registra en este plan. Las empresas que ya existen no cambian. 0 = se cobra desde el primer día."
                />
              </fieldset>
              <label className="grid gap-2 text-sm">
                Qué incluye
                <textarea
                  rows={7}
                  value={textoIncluye}
                  onChange={(e) => setTextoIncluye(e.target.value)}
                  placeholder={'Citas\nRecordatorios'}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
                <span className="text-xs text-muted-foreground">Una línea por cosa. Es texto libre: puedes sumar o quitar lo que quieras.</span>
              </label>
              {edicion.colaborador ? null : (
                <ModulosDelPlan valor={edicion.modulos ?? VACIO.modulos!} alCambiar={(modulos) => setEdicion({ ...edicion, modulos })} />
              )}
              <fieldset disabled={Boolean(edicion.colaborador)} className={cn('grid gap-3', edicion.colaborador && 'hidden')}>
                <p className="text-xs text-muted-foreground">Cada número es un tope de verdad: al llegar, Belly no deja crear más. 0 = sin tope.</p>
                <GrupoLimite titulo="Personas y grupos">
                  <Campo
                    etiqueta="Grupos"
                    type="number"
                    min={0}
                    value={edicion.max_equipos ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_equipos: Number(e.target.value) })}
                    ayuda="Cuántos grupos de atención puede armar."
                  />
                  <Campo
                    etiqueta="Personas en cada grupo"
                    type="number"
                    min={0}
                    value={edicion.max_personas_equipo ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_personas_equipo: Number(e.target.value) })}
                    ayuda="Tope dentro de un solo grupo. 5 aquí no es el total de la empresa."
                  />
                  <Campo
                    etiqueta="Personas en toda la empresa"
                    type="number"
                    min={0}
                    value={edicion.max_personas ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_personas: Number(e.target.value) })}
                    ayuda="Cuentas en total, sumando todos los grupos. Puede ser mayor que el tope de un grupo."
                  />
                </GrupoLimite>
                <GrupoLimite titulo="WhatsApp">
                  <Campo
                    etiqueta="Chats nuevos al mes"
                    type="number"
                    min={0}
                    value={edicion.max_conversaciones ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_conversaciones: Number(e.target.value) })}
                    ayuda="Conversaciones que puede abrir en el mes. No cuenta cada mensaje."
                  />
                  <Campo
                    etiqueta="Números de WhatsApp"
                    type="number"
                    min={0}
                    value={edicion.max_numeros ?? 1}
                    onChange={(e) => setEdicion({ ...edicion, max_numeros: Number(e.target.value) })}
                    ayuda="Cuántos números puede conectar."
                  />
                  <Campo
                    etiqueta="Campañas masivas al mes"
                    type="number"
                    min={0}
                    value={edicion.max_envios ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_envios: Number(e.target.value) })}
                    ayuda="Cuántas campañas de envío masivo puede lanzar en el mes. 5 = cinco campañas, no cinco mensajes."
                  />
                  <Campo
                    etiqueta="Plantillas de Meta"
                    type="number"
                    min={0}
                    value={edicion.max_plantillas ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_plantillas: Number(e.target.value) })}
                    ayuda="Plantillas aprobadas por Meta que puede tener creadas."
                  />
                  <Campo
                    etiqueta="Respuestas rápidas"
                    type="number"
                    min={0}
                    value={edicion.max_respuestas ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_respuestas: Number(e.target.value) })}
                    ayuda="Textos cortos del rayo del chat. No son plantillas de Meta."
                  />
                </GrupoLimite>
                <GrupoLimite titulo="Catálogo y automatización">
                  <Campo
                    etiqueta="Productos"
                    type="number"
                    min={0}
                    value={edicion.max_productos ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_productos: Number(e.target.value) })}
                    ayuda="Productos o servicios en el catálogo."
                  />
                  <Campo
                    etiqueta="Familias"
                    type="number"
                    min={0}
                    value={edicion.max_familias ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_familias: Number(e.target.value) })}
                    ayuda="Grupos del catálogo, por ejemplo Bebidas o Servicios."
                  />
                  <Campo
                    etiqueta="Flujos automáticos"
                    type="number"
                    min={0}
                    value={edicion.max_flujos ?? 0}
                    onChange={(e) => setEdicion({ ...edicion, max_flujos: Number(e.target.value) })}
                    ayuda="Bots de respuestas automáticas."
                  />
                </GrupoLimite>
              </fieldset>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  {edicion.colaborador ? 'Se ofrece al registrarse (no en Membresía)' : 'Se ofrece en Membresía y al registrarse'}
                  <span className="block text-xs text-muted-foreground">Apagado: las empresas que ya lo tienen lo siguen usando.</span>
                </span>
                <Switch checked={edicion.activo !== false} onCheckedChange={(v) => setEdicion({ ...edicion, activo: v })} />
              </label>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEdicion(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={guardar.isPending}>
                  Guardar
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Qué funciones trae el plan. Si un módulo necesita otro (la IA necesita el reparto), el segundo queda prendido. */
function ModulosDelPlan({ valor, alCambiar }: { valor: ModulosPlan; alCambiar: (valor: ModulosPlan) => void }) {
  const requeridoPor = (modulo: keyof ModulosPlan) =>
    MODULOS.filter((m) => valor[m.id] && REQUIERE[m.id]?.includes(modulo)).map((m) => m.titulo)

  return (
    <fieldset className="grid gap-2 rounded-xl border border-border p-3">
      <legend className="px-1 text-xs font-medium text-muted-foreground">Qué incluye de verdad</legend>
      <p className="text-xs text-muted-foreground">Lo que esté apagado no aparece en el menú de la empresa y la API lo rechaza.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {MODULOS.map((modulo) => {
          const necesitan = requeridoPor(modulo.id)
          return (
            <label key={modulo.id} className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2 text-sm">
              <span className="min-w-0">
                {modulo.titulo}
                {necesitan.length ? <span className="block text-[11px] text-muted-foreground">Lo necesita: {necesitan.join(', ')}</span> : null}
              </span>
              <Switch
                checked={valor[modulo.id]}
                disabled={necesitan.length > 0}
                onCheckedChange={(v) => alCambiar(conDependencias({ ...valor, [modulo.id]: v }))}
              />
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function GrupoLimite({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-3 rounded-xl border border-border p-3">
      <legend className="px-1 text-xs font-medium text-muted-foreground">{titulo}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

function VistaPrecios({ monto, moneda }: { monto: number; moneda: string }) {
  const consulta = useQuery({
    queryKey: ['vista-monedas', monto, moneda],
    queryFn: () => verPreciosPlan(monto, moneda),
    enabled: monto > 0,
  })
  if (monto <= 0) return <p className="text-xs text-muted-foreground">Con precio 0 se ve gratis en todos los países.</p>
  return (
    <div className="grid gap-2 rounded-xl border border-border bg-muted/30 p-3">
      <p className="text-xs font-medium">Así se ve en cada país</p>
      {consulta.isLoading ? <p className="text-xs text-muted-foreground">Calculando…</p> : null}
      {consulta.isError ? <p className="text-xs text-muted-foreground">No pude traer el cambio de hoy. El precio se guarda igual en {moneda}.</p> : null}
      <div className="flex flex-wrap gap-2">
        {(consulta.data ?? []).map((fila) => (
          <span key={fila.codigo} className="rounded-full bg-background px-2.5 py-1 text-xs ring-1 ring-border">
            {fila.pais} · {fila.monto === null ? '—' : dinero(fila.monto, fila.moneda)}
          </span>
        ))}
      </div>
    </div>
  )
}

