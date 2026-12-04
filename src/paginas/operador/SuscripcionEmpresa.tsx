import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, CalendarPlus, History, LoaderCircle, PlayCircle, Receipt, XCircle } from 'lucide-react'
import { accionSuscripcion, leerSuscripcionEmpresa, type AccionSuscripcion, type EmpresaOperador } from '@/api'
import { Campo, CampoSelect } from '@/components/Campo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { dinero } from '@/lib/adicionales'
import { avisoError, avisoExito } from '@/lib/avisos'
import { fechaSuscripcion, NOMBRE_ESTADO, rangoPeriodo } from '@/lib/suscripcion'
import { cn } from '@/lib/utils'
import { cuentaBloqueada, type EstadoCuenta } from '@/sesion'

type Panel = 'pagar' | 'prueba' | 'suspender' | 'reactivar' | 'cancelar' | null

const METODOS = ['Transferencia', 'Yape', 'Plin', 'Efectivo', 'Tarjeta', 'Otro']

const AVISO: Record<AccionSuscripcion, string> = {
  pagar: 'Pago registrado: la cuenta queda activa',
  'extender-prueba': 'Días de prueba agregados',
  suspender: 'Cuenta suspendida',
  reactivar: 'Cuenta reactivada',
  cancelar: 'Suscripción actualizada',
  renovacion: 'Renovación actualizada',
}

/** El dueño ve y maneja el ciclo de una empresa: cobros, prueba, suspensión y cancelación. */
export function SuscripcionEmpresa({ empresa, alCerrar }: { empresa: EmpresaOperador | null; alCerrar: () => void }) {
  return (
    <Dialog open={empresa !== null} onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        {empresa ? <Contenido empresa={empresa} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function Contenido({ empresa }: { empresa: EmpresaOperador }) {
  const cliente = useQueryClient()
  const clave = ['operador-suscripcion', empresa.id]
  const consulta = useQuery({ queryKey: clave, queryFn: () => leerSuscripcionEmpresa(empresa.id) })
  const [panel, setPanel] = useState<Panel>(null)
  const [pago, setPago] = useState({ metodo: 'Transferencia', referencia: '', nota: '' })
  const [dias, setDias] = useState(7)
  const [motivo, setMotivo] = useState('')

  const accion = useMutation({
    mutationFn: ({ tipo, cuerpo }: { tipo: AccionSuscripcion; cuerpo?: Record<string, unknown> }) =>
      accionSuscripcion(empresa.id, tipo, cuerpo),
    onSuccess: (datos, { tipo }) => {
      cliente.setQueryData(clave, datos)
      avisoExito(AVISO[tipo])
      setPanel(null)
      void cliente.invalidateQueries({ queryKey: ['operador-empresas'] })
      void cliente.invalidateQueries({ queryKey: ['operador-pagos'] })
    },
    onError: (error) => avisoError(error, 'No se pudo completar'),
  })

  const datos = consulta.data
  const cuenta = datos?.estado

  function enviar(evento: FormEvent, tipo: AccionSuscripcion, cuerpo: Record<string, unknown>) {
    evento.preventDefault()
    accion.mutate({ tipo, cuerpo })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-center gap-2">
          {empresa.nombre}
          {cuenta ? <BadgeEstado cuenta={cuenta} /> : null}
        </DialogTitle>
        <DialogDescription>
          {empresa.plan_nombre}
          {datos?.cobro_mensual.monto ? ` · ${dinero(datos.cobro_mensual.monto, datos.cobro_mensual.moneda, 2)} al mes con adicionales` : ' · sin costo'}
          {datos ? ` · ${datos.dias_gracia} días para pagar cada cobro` : ''}
        </DialogDescription>
      </DialogHeader>

      {!datos || !cuenta ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <Dato titulo="Prueba hasta" valor={fechaSuscripcion(cuenta.prueba_hasta)} />
            <Dato
              titulo="Periodo pagado"
              valor={cuenta.periodo_inicio && cuenta.periodo_fin ? `${fechaSuscripcion(cuenta.periodo_inicio)} – ${fechaSuscripcion(cuenta.periodo_fin)}` : '—'}
            />
            <Dato titulo="Renovación" valor={cuenta.renovar === false ? 'Apagada' : 'Automática'} />
            {cuenta.pago ? (
              <Dato
                titulo={cuenta.estado === 'suspendida' ? 'Debe' : 'Cobro por pagar'}
                valor={`${dinero(cuenta.pago.monto, cuenta.pago.moneda, 2)} · ${rangoPeriodo(cuenta.pago)}`}
                destacado
              />
            ) : null}
            {cuenta.estado === 'por_pagar' ? <Dato titulo="Fecha límite" valor={fechaSuscripcion(cuenta.gracia_hasta)} destacado /> : null}
            {cuenta.proximo_cobro ? (
              <Dato
                titulo="Próximo cobro"
                valor={`${dinero(cuenta.proximo_cobro.monto, cuenta.proximo_cobro.moneda, 2)} · ${fechaSuscripcion(cuenta.proximo_cobro.fecha)}`}
              />
            ) : null}
            {cuentaBloqueada(cuenta) ? (
              <Dato
                titulo={cuenta.estado === 'cancelada' ? 'Cancelada' : 'Suspendida'}
                valor={`${fechaSuscripcion(cuenta.estado === 'cancelada' ? cuenta.cancelada_at : cuenta.suspendida_at)}${cuenta.motivo ? ` · ${cuenta.motivo}` : ''}`}
                destacado
              />
            ) : null}
          </dl>

          <div className="flex flex-wrap gap-2">
            <BotonPanel activo={panel === 'pagar'} onClick={() => setPanel(panel === 'pagar' ? null : 'pagar')} icono={Receipt}>
              Registrar pago
            </BotonPanel>
            <BotonPanel activo={panel === 'prueba'} onClick={() => setPanel(panel === 'prueba' ? null : 'prueba')} icono={CalendarPlus}>
              Dar días de prueba
            </BotonPanel>
            {cuentaBloqueada(cuenta) ? (
              <BotonPanel activo={panel === 'reactivar'} onClick={() => setPanel(panel === 'reactivar' ? null : 'reactivar')} icono={PlayCircle}>
                Reactivar
              </BotonPanel>
            ) : (
              <BotonPanel activo={panel === 'suspender'} onClick={() => setPanel(panel === 'suspender' ? null : 'suspender')} icono={Ban}>
                Suspender
              </BotonPanel>
            )}
            {cuenta.estado !== 'cancelada' ? (
              <BotonPanel activo={panel === 'cancelar'} onClick={() => setPanel(panel === 'cancelar' ? null : 'cancelar')} icono={XCircle}>
                Cancelar
              </BotonPanel>
            ) : null}
          </div>

          {panel === 'pagar' ? (
            <form className="grid gap-3 rounded-xl border p-4" onSubmit={(e) => enviar(e, 'pagar', pago)}>
              <p className="text-sm text-muted-foreground">
                {cuenta.pago
                  ? `Marca como pagado el cobro de ${dinero(cuenta.pago.monto, cuenta.pago.moneda, 2)}. La cuenta queda activa un mes desde el inicio de ese periodo (o desde hoy si pagó tarde).`
                  : 'No hay un cobro abierto: se registra el pago del siguiente mes y se suma al periodo actual.'}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <CampoSelect etiqueta="Método" value={pago.metodo} onChange={(e) => setPago({ ...pago, metodo: e.target.value })}>
                  {METODOS.map((metodo) => (
                    <option key={metodo}>{metodo}</option>
                  ))}
                </CampoSelect>
                <Campo etiqueta="N.º de operación" opcional value={pago.referencia} onChange={(e) => setPago({ ...pago, referencia: e.target.value })} />
              </div>
              <Campo etiqueta="Nota" opcional value={pago.nota} onChange={(e) => setPago({ ...pago, nota: e.target.value })} />
              <Enviar pendiente={accion.isPending}>Confirmar pago</Enviar>
            </form>
          ) : null}

          {panel === 'prueba' ? (
            <form className="grid gap-3 rounded-xl border p-4" onSubmit={(e) => enviar(e, 'extender-prueba', { dias })}>
              <p className="text-sm text-muted-foreground">
                {cuenta.estado === 'prueba'
                  ? 'Se suman a la prueba que ya tiene.'
                  : 'La cuenta vuelve a prueba desde hoy, sin cobrar. Si estaba suspendida, se reactiva. El cobro pendiente se recalcula al terminar.'}
              </p>
              <Campo etiqueta="Días" type="number" min={1} max={90} value={dias} onChange={(e) => setDias(Number(e.target.value))} />
              <Enviar pendiente={accion.isPending}>Dar {dias} {dias === 1 ? 'día' : 'días'}</Enviar>
            </form>
          ) : null}

          {panel === 'suspender' ? (
            <form className="grid gap-3 rounded-xl border border-rose-200 p-4" onSubmit={(e) => enviar(e, 'suspender', { motivo })}>
              <p className="text-sm text-muted-foreground">
                Los asesores salen al instante y no pueden entrar. El admin solo ve Membresía. Los chats de WhatsApp se siguen guardando.
              </p>
              <Campo etiqueta="Motivo" opcional placeholder="Falta de pago" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              <Enviar pendiente={accion.isPending} peligro>
                Suspender ahora
              </Enviar>
            </form>
          ) : null}

          {panel === 'reactivar' ? (
            <form className="grid gap-3 rounded-xl border p-4" onSubmit={(e) => enviar(e, 'reactivar', { dias })}>
              <p className="text-sm text-muted-foreground">
                Si aún tiene días pagados, vuelve a activa. Si debe, vuelve a «pago pendiente» con este plazo para pagar; si no paga, se suspende sola otra vez.
              </p>
              <Campo etiqueta="Días para pagar" type="number" min={1} max={30} value={dias} onChange={(e) => setDias(Number(e.target.value))} />
              <Enviar pendiente={accion.isPending}>Reactivar</Enviar>
            </form>
          ) : null}

          {panel === 'cancelar' ? (
            <div className="grid gap-3 rounded-xl border border-rose-200 p-4">
              <p className="text-sm text-muted-foreground">
                Al final del periodo: sigue usando Belly hasta que termine lo pagado y no se le vuelve a cobrar. Ahora: se cierra hoy y se
                anula el cobro pendiente.
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                {cuenta.renovar !== false ? (
                  <Button variant="outline" disabled={accion.isPending} onClick={() => accion.mutate({ tipo: 'cancelar', cuerpo: { inmediato: false } })}>
                    Al final del periodo
                  </Button>
                ) : (
                  <Button variant="outline" disabled={accion.isPending} onClick={() => accion.mutate({ tipo: 'renovacion', cuerpo: { renovar: true } })}>
                    Volver a renovar
                  </Button>
                )}
                <Button
                  variant="destructive"
                  disabled={accion.isPending}
                  onClick={() => {
                    if (window.confirm(`¿Cancelar hoy la suscripción de ${empresa.nombre}?`)) {
                      accion.mutate({ tipo: 'cancelar', cuerpo: { inmediato: true } })
                    }
                  }}
                >
                  Cancelar ahora
                </Button>
              </div>
            </div>
          ) : null}

          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <History className="size-4" />
              Historial
            </h3>
            {datos.eventos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin movimientos todavía.</p>
            ) : (
              <ol className="space-y-2 border-l pl-4">
                {datos.eventos.map((evento) => (
                  <li key={evento.id} className="relative text-sm">
                    <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-muted-foreground/40" />
                    <p>{evento.detalle || evento.tipo}</p>
                    <p className="text-xs text-muted-foreground">{fechaHora(evento.fecha)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </>
  )
}

export function BadgeEstado({ cuenta }: { cuenta: EstadoCuenta }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        cuenta.estado === 'prueba' && 'border-primary/30 bg-primary/10 text-primary',
        cuenta.estado === 'activa' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
        cuenta.estado === 'por_pagar' && 'border-amber-200 bg-amber-50 text-amber-800',
        cuentaBloqueada(cuenta) && 'border-rose-200 bg-rose-50 text-rose-700',
      )}
    >
      {NOMBRE_ESTADO[cuenta.estado] ?? cuenta.estado}
    </Badge>
  )
}

function Dato({ titulo, valor, destacado }: { titulo: string; valor: string; destacado?: boolean }) {
  return (
    <div className={cn('rounded-lg bg-muted/60 px-3 py-2', destacado && 'bg-amber-50 text-amber-900')}>
      <dt className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">{titulo}</dt>
      <dd className="mt-0.5 font-medium">{valor}</dd>
    </div>
  )
}

function BotonPanel({
  activo,
  onClick,
  icono: Icono,
  children,
}: {
  activo: boolean
  onClick: () => void
  icono: typeof Receipt
  children: string
}) {
  return (
    <Button type="button" size="sm" variant={activo ? 'default' : 'outline'} onClick={onClick}>
      <Icono />
      {children}
    </Button>
  )
}

function Enviar({ pendiente, peligro, children }: { pendiente: boolean; peligro?: boolean; children: ReactNode }) {
  return (
    <div className="flex justify-end">
      <Button type="submit" variant={peligro ? 'destructive' : 'default'} disabled={pendiente}>
        {pendiente ? <LoaderCircle className="animate-spin" /> : null}
        {children}
      </Button>
    </div>
  )
}

function fechaHora(valor: string | null) {
  if (!valor) return ''
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) return valor
  return fecha.toLocaleString('es-PE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
