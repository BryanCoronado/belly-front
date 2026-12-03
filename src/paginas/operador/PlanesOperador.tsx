import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { eliminarPlan, guardarPlan, listarPlanes, type PlanBelly } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { Campo } from '@/components/Campo'
import { TarjetaPlan } from '@/components/TarjetaPlan'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { avisoError, avisoExito } from '@/lib/avisos'
import { PAISES_TELEFONO, paisPorCodigo } from '@/lib/paises'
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
  incluye_agente_ia: false,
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
        descripcion={`Así lo ve quien se registra en ${paisPorCodigo(pais).nombre}. El precio que guardas sigue en soles.`}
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

      {consulta.isFetching && !consulta.isPending ? (
        <p className="text-xs text-muted-foreground">Actualizando precios…</p>
      ) : null}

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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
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
              <Campo etiqueta="Nombre" value={edicion.nombre ?? ''} onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value, clave: edicion.id ? edicion.clave : e.target.value })} required />
              <Campo etiqueta="Descripción" value={edicion.descripcion ?? ''} onChange={(e) => setEdicion({ ...edicion, descripcion: e.target.value })} />
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Precio al mes" type="number" min={0} step="0.01" value={edicion.precio_mensual ?? 0} onChange={(e) => setEdicion({ ...edicion, precio_mensual: Number(e.target.value) })} />
                <Campo etiqueta="Moneda base" value={edicion.moneda ?? 'PEN'} onChange={(e) => setEdicion({ ...edicion, moneda: e.target.value.toUpperCase() })} />
              </div>
              <p className="text-xs text-muted-foreground">En Membresía cada empresa lo ve convertido a la moneda de su país.</p>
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
              <p className="text-xs text-muted-foreground">Límites: pon 0 si no hay tope.</p>
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Conversaciones / mes" type="number" min={0} value={edicion.max_conversaciones ?? 0} onChange={(e) => setEdicion({ ...edicion, max_conversaciones: Number(e.target.value) })} />
                <Campo etiqueta="Equipos" type="number" min={0} value={edicion.max_equipos ?? 0} onChange={(e) => setEdicion({ ...edicion, max_equipos: Number(e.target.value) })} />
                <Campo etiqueta="Personas por equipo" type="number" min={0} value={edicion.max_personas_equipo ?? 0} onChange={(e) => setEdicion({ ...edicion, max_personas_equipo: Number(e.target.value) })} />
                <Campo etiqueta="Personas en total" type="number" min={0} value={edicion.max_personas ?? 0} onChange={(e) => setEdicion({ ...edicion, max_personas: Number(e.target.value) })} />
                <Campo etiqueta="Flujos" type="number" min={0} value={edicion.max_flujos ?? 0} onChange={(e) => setEdicion({ ...edicion, max_flujos: Number(e.target.value) })} />
                <Campo etiqueta="Envíos / mes" type="number" min={0} value={edicion.max_envios ?? 0} onChange={(e) => setEdicion({ ...edicion, max_envios: Number(e.target.value) })} />
                <Campo etiqueta="Números WhatsApp" type="number" min={0} value={edicion.max_numeros ?? 1} onChange={(e) => setEdicion({ ...edicion, max_numeros: Number(e.target.value) })} />
              </div>
              <label className="flex items-center justify-between gap-3 text-sm">
                Incluye asistente IA
                <Switch checked={Boolean(edicion.incluye_agente_ia)} onCheckedChange={(v) => setEdicion({ ...edicion, incluye_agente_ia: v })} />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm">
                Visible para asignar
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

