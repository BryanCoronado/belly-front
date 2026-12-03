import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { eliminarAdicional, guardarAdicional, listarAdicionales, type AdicionalBelly } from '@/api'
import { Campo } from '@/components/Campo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { CAMPOS_ADICIONAL, campoAdicional, dinero, precioAdicional, queSuma } from '@/lib/adicionales'
import { avisoError, avisoExito } from '@/lib/avisos'

const CLAVE = ['operador-adicionales']
const EASE = [0.22, 1, 0.36, 1] as const

const VACIO: Partial<AdicionalBelly> = {
  nombre: '',
  descripcion: '',
  campo: 'max_numeros',
  cantidad: 1,
  precio_mensual: 0,
  moneda: 'PEN',
  maximo: 0,
  activo: true,
}

export function AdicionalesOperador({ pais }: { pais: string }) {
  const cliente = useQueryClient()
  const reducir = useReducedMotion()
  const consulta = useQuery({
    queryKey: [...CLAVE, pais],
    queryFn: () => listarAdicionales(pais),
    placeholderData: (anterior) => anterior,
  })
  const [edicion, setEdicion] = useState<Partial<AdicionalBelly> | null>(null)

  const guardar = useMutation({
    mutationFn: () => guardarAdicional(edicion ?? {}, edicion?.id),
    onSuccess: () => {
      avisoExito(edicion?.id ? 'Adicional actualizado' : 'Adicional creado')
      setEdicion(null)
      void cliente.invalidateQueries({ queryKey: CLAVE })
    },
    onError: (error) => avisoError(error, 'No se pudo guardar'),
  })

  const borrar = useMutation({
    mutationFn: eliminarAdicional,
    onSuccess: () => {
      avisoExito('Adicional eliminado')
      void cliente.invalidateQueries({ queryKey: CLAVE })
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar'),
  })

  const adicionales = consulta.data ?? []
  const esIa = edicion?.campo === 'incluye_agente_ia'

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-heading text-xl font-bold tracking-[-0.03em]">Adicionales</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Lo que una empresa suma a su plan desde Membresía. Cada paquete sube el cupo y el cobro del mes.
          </p>
        </div>
        <Button variant="outline" onClick={() => setEdicion({ ...VACIO })}>
          <Plus />
          Nuevo adicional
        </Button>
      </div>

      {consulta.isPending ? (
        <p className="text-sm text-muted-foreground">Cargando adicionales…</p>
      ) : adicionales.length === 0 ? (
        <p className="superficie p-6 text-sm text-muted-foreground">Aún no hay adicionales.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {adicionales.map((item, indice) => {
            const Icono = campoAdicional(item.campo).icono
            const precio = precioAdicional(item)
            return (
              <motion.article
                key={item.id}
                className="superficie flex flex-col gap-3 p-4"
                initial={reducir ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: indice * 0.05, duration: 0.35, ease: EASE }}
                whileHover={reducir ? undefined : { y: -4 }}
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icono className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-5">{item.nombre}</p>
                    <p className="text-xs text-muted-foreground">{item.descripcion}</p>
                  </div>
                  {!item.activo ? <Badge variant="outline">Oculto</Badge> : null}
                </div>
                <p className="font-heading text-2xl font-bold tracking-[-0.03em]">
                  {dinero(precio.monto, precio.moneda)}
                  <span className="text-sm font-medium text-muted-foreground"> / mes</span>
                </p>
                <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                  <span className="rounded-full bg-muted px-2.5 py-1">{queSuma(item)}</span>
                  <span className="rounded-full bg-muted px-2.5 py-1">
                    {item.maximo > 0 ? `Hasta ${item.maximo}` : 'Sin tope de paquetes'}
                  </span>
                </div>
                <div className="mt-auto flex gap-2">
                  <Button size="sm" className="flex-1" variant="outline" onClick={() => setEdicion(item)}>
                    Editar
                  </Button>
                  <Button size="sm" variant="ghost" disabled={borrar.isPending} onClick={() => borrar.mutate(item.id)}>
                    Borrar
                  </Button>
                </div>
              </motion.article>
            )
          })}
        </div>
      )}

      <Dialog open={edicion !== null} onOpenChange={(abierto) => !abierto && setEdicion(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{edicion?.id ? 'Editar adicional' : 'Nuevo adicional'}</DialogTitle>
          </DialogHeader>
          {edicion ? (
            <form
              className="grid gap-3"
              onSubmit={(evento) => {
                evento.preventDefault()
                guardar.mutate()
              }}
            >
              <Campo etiqueta="Nombre" value={edicion.nombre ?? ''} onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })} required />
              <Campo etiqueta="Descripción" value={edicion.descripcion ?? ''} onChange={(e) => setEdicion({ ...edicion, descripcion: e.target.value })} />
              <label className="grid gap-2 text-sm">
                Qué sube
                <select
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  value={edicion.campo ?? 'max_numeros'}
                  onChange={(e) => setEdicion({ ...edicion, campo: e.target.value as AdicionalBelly['campo'] })}
                >
                  {CAMPOS_ADICIONAL.map((campo) => (
                    <option key={campo.valor} value={campo.valor}>
                      {campo.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Precio al mes" type="number" min={0} step="0.01" value={edicion.precio_mensual ?? 0} onChange={(e) => setEdicion({ ...edicion, precio_mensual: Number(e.target.value) })} />
                <Campo etiqueta="Moneda base" value={edicion.moneda ?? 'PEN'} onChange={(e) => setEdicion({ ...edicion, moneda: e.target.value.toUpperCase() })} />
              </div>
              {esIa ? null : (
                <div className="grid grid-cols-2 gap-3">
                  <Campo etiqueta="Suma por paquete" type="number" min={1} value={edicion.cantidad ?? 1} onChange={(e) => setEdicion({ ...edicion, cantidad: Number(e.target.value) })} />
                  <Campo etiqueta="Máximo de paquetes" type="number" min={0} value={edicion.maximo ?? 0} onChange={(e) => setEdicion({ ...edicion, maximo: Number(e.target.value) })} />
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {esIa ? 'Se contrata una sola vez y activa el asistente.' : 'Máximo 0 = la empresa puede sumar los que quiera.'} No se ofrece a planes que ya lo traen sin tope.
              </p>
              <label className="flex items-center justify-between gap-3 text-sm">
                Visible en Membresía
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
    </section>
  )
}
