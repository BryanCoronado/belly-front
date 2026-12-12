import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { ArrowUpRight, CalendarX2, CheckCircle2, Clock, Lock, Receipt, Wallet } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Link, Navigate } from 'react-router-dom'
import { cambiarRenovacion, leerCostosWhatsapp, leerCuentaEmpresa, type CuentaEmpresa } from '@/api'
import { BotonComunidad, BotonContactoBelly } from '@/components/AyudaBelly'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { IconoWhatsapp } from '@/components/IconoWhatsapp'
import { TablaResponsiva } from '@/components/TablaResponsiva'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { dinero, limiteIncluido, precioAdicional } from '@/lib/adicionales'
import { avisoError, avisoExito } from '@/lib/avisos'
import { fechaSuscripcion, montoProximo, NOMBRE_ESTADO, quedanDias, rangoPeriodo } from '@/lib/suscripcion'
import { cn } from '@/lib/utils'
import { montoPendiente } from '@/lib/ventas'
import { ArmaTuPlan } from '@/paginas/cuenta/ArmaTuPlan'
import { esAdministrador, leerSesion, sincronizarCuenta, type EstadoCuenta } from '@/sesion'

const EASE = [0.22, 1, 0.36, 1] as const

export function Cuenta() {
  if (!esAdministrador(leerSesion()?.usuario)) {
    return <Navigate to="/inicio" replace />
  }

  return <PanelCuenta />
}

function PanelCuenta() {
  const consulta = useQuery({ queryKey: ['cuenta-empresa'], queryFn: leerCuentaEmpresa })
  const pagos = consulta.data?.pagos ?? []
  const estadoCuenta = consulta.data?.estado_cuenta
  useEffect(() => sincronizarCuenta(estadoCuenta), [estadoCuenta])

  return (
    <div className="space-y-10">
      <CabeceraPagina titulo="Membresía" descripcion="Lo que tienes hoy, cuánto usas y cómo mejorar tu plan." />

      <section className="superficie flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-heading text-lg font-bold tracking-[-0.03em]">Comunidad Belly</h2>
          <p className="text-sm text-muted-foreground">Entra al grupo de WhatsApp o escríbenos directo si te trabas.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BotonComunidad />
          <BotonContactoBelly />
        </div>
      </section>

      {consulta.isPending || !consulta.data ? (
        <div className="space-y-4">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : (
        <>
          <TuPlanHoy cuenta={consulta.data} />
          {consulta.data.plan.colaborador ? null : <ArmaTuPlan key={consulta.dataUpdatedAt} cuenta={consulta.data} />}
        </>
      )}

      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="font-heading text-xl font-bold tracking-[-0.03em]">Tus pagos</h2>
          <p className="text-sm text-muted-foreground">Cada cobro de Belly y el periodo que cubre.</p>
        </div>
        <TablaResponsiva
          filas={pagos}
          cargando={consulta.isPending}
          clave={(fila) => String(fila.id)}
          vacio={{
            icono: Receipt,
            titulo: 'Sin cargos',
            texto: 'Las facturas del plan aparecen aquí.',
          }}
          columnas={[
            { titulo: 'Periodo', principal: true, celda: (fila) => rangoPeriodo(fila) },
            {
              titulo: 'Monto',
              celda: (fila) => dinero(fila.monto_local ?? fila.monto, fila.moneda_local ?? fila.moneda, 2),
            },
            {
              titulo: 'Estado',
              celda: (fila) => (
                <Badge variant={fila.estado === 'pagado' ? 'secondary' : 'outline'}>{etiqueta(fila.estado)}</Badge>
              ),
            },
            { titulo: 'Pagado', celda: (fila) => (fila.pagado_at ? fechaCorta(fila.pagado_at) : '—') },
          ]}
        />
      </section>
    </div>
  )
}

function TuPlanHoy({ cuenta }: { cuenta: CuentaEmpresa }) {
  const reducir = useReducedMotion()
  const meta = useQuery({ queryKey: ['costos-whatsapp'], queryFn: leerCostosWhatsapp, retry: false })
  const { plan, uso, total } = cuenta
  const monto = total ? (total.monto_local ?? total.monto) : (plan.precio_local ?? plan.precio_mensual)
  const moneda = total ? (total.moneda_local ?? total.moneda) : (plan.moneda_local ?? plan.moneda ?? 'PEN')
  const contratados = plan.colaborador ? [] : (cuenta.adicionales ?? []).filter((item) => (item.contratado ?? 0) > 0)

  const cupos = uso
    ? [
        { campo: 'max_conversaciones' as const, etiqueta: 'Chats este mes', usado: uso.conversaciones, tope: plan.max_conversaciones, fijo: true },
        { campo: 'max_personas' as const, etiqueta: 'Personas en la empresa', usado: uso.personas, tope: plan.max_personas, fijo: true },
        { campo: 'max_equipos' as const, etiqueta: 'Grupos', usado: uso.equipos, tope: plan.max_equipos, fijo: true },
        { campo: 'max_flujos' as const, etiqueta: 'Flujos', usado: uso.flujos, tope: plan.max_flujos, fijo: true },
        { campo: 'max_envios' as const, etiqueta: 'Campañas masivas este mes', usado: uso.envios, tope: plan.max_envios, fijo: false },
        { campo: 'max_plantillas' as const, etiqueta: 'Plantillas de Meta', usado: uso.plantillas ?? 0, tope: plan.max_plantillas ?? 0, fijo: false },
        { campo: 'max_productos' as const, etiqueta: 'Productos', usado: uso.productos ?? 0, tope: plan.max_productos ?? 0, fijo: false },
        { campo: 'max_familias' as const, etiqueta: 'Familias', usado: uso.familias ?? 0, tope: plan.max_familias ?? 0, fijo: false },
        { campo: 'max_respuestas' as const, etiqueta: 'Respuestas rápidas', usado: uso.respuestas ?? 0, tope: plan.max_respuestas ?? 0, fijo: false },
      ]
        .filter((cupo) => limiteIncluido(plan, cupo.campo) && (cupo.fijo || cupo.tope > 0 || plan.colaborador))
        .map(({ etiqueta, usado, tope }) => ({ etiqueta, usado, tope }))
    : []

  return (
    <motion.section
      className="superficie grid gap-6 overflow-hidden p-5 sm:p-6 lg:grid-cols-12"
      initial={reducir ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
    >
      <div className="flex flex-col gap-4 lg:col-span-5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Tu plan hoy</p>
          <EstadoBadge cuenta={cuenta.estado_cuenta} />
        </div>
        <div>
          <h2 className="font-heading text-4xl font-bold tracking-[-0.04em]">{plan.nombre}</h2>
          {plan.colaborador ? (
            <p className="mt-2 rounded-xl bg-violet-50 p-3 text-sm text-violet-800">
              Eres colaborador de Belly: tienes todo lo que ofrecemos, sin límites y sin cobro mensual.
            </p>
          ) : (
            <>
              <p className="mt-1 text-lg font-semibold tabular-nums">{monto ? `${dinero(monto, moneda, 2)} al mes` : 'Gratis'}</p>
              <CicloSuscripcion cuenta={cuenta.estado_cuenta} />
            </>
          )}
          {plan.descripcion ? <p className="mt-1 text-sm text-muted-foreground">{plan.descripcion}</p> : null}
        </div>

        {contratados.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">Con estos adicionales</p>
            <div className="flex flex-wrap gap-1.5">
              {contratados.map((item) => (
                <span key={item.id} className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                  {item.contratado} × {item.nombre} · {dinero(precioAdicional(item).monto * (item.contratado ?? 0), precioAdicional(item).moneda)}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-3 rounded-xl bg-muted/60 p-3">
          <IconoWhatsapp className="size-5 shrink-0" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-medium">Mensajes de WhatsApp:</span>{' '}
            <span className="text-muted-foreground">
              {meta.data
                ? `US$ ${meta.data.costo_usd.toFixed(2)} este mes, lo cobra Meta aparte`
                : 'los cobra Meta aparte'}
            </span>
          </p>
          <Link to="/integraciones/costos" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
            Ver
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-7">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Cuánto estás usando</p>
        {cupos.map((cupo, indice) => (
          <BarraCupo key={cupo.etiqueta} {...cupo} delay={indice * 0.06} reducir={!!reducir} />
        ))}
      </div>
    </motion.section>
  )
}

/** Qué pasa con la suscripción y cuándo: fin de prueba, próximo cobro, plazo para pagar o suspensión. */
function CicloSuscripcion({ cuenta }: { cuenta?: EstadoCuenta }) {
  const cliente = useQueryClient()
  const renovacion = useMutation({
    mutationFn: cambiarRenovacion,
    onSuccess: (estado) => {
      sincronizarCuenta(estado)
      avisoExito(estado.renovar ? 'Renovación activada' : 'Renovación cancelada', estado.renovar
        ? 'Tu plan se renovará solo al terminar el periodo.'
        : `Sigues con tu plan hasta el ${fechaSuscripcion(estado.periodo_fin ?? estado.prueba_hasta)}.`)
      void cliente.invalidateQueries({ queryKey: ['cuenta-empresa'] })
    },
    onError: (error) => avisoError(error, 'No se pudo cambiar la renovación'),
  })
  if (!cuenta) return null

  const proximo = montoProximo(cuenta)
  const pendiente = montoPendiente(cuenta)
  const linea = (() => {
    switch (cuenta.estado) {
      case 'prueba':
        if (cuenta.renovar === false) {
          return `Gratis hasta el ${fechaSuscripcion(cuenta.prueba_hasta)}. Pediste no continuar: ese día tu cuenta se cierra.`
        }
        return `Gratis hasta el ${fechaSuscripcion(cuenta.prueba_hasta)}.${proximo ? ` Ese día se genera tu primer cobro de ${proximo}.` : ''}`
      case 'activa':
        if (!cuenta.periodo_fin) return ''
        return cuenta.renovar === false
          ? `Pagado hasta el ${fechaSuscripcion(cuenta.periodo_fin)}. No se renovará: ese día tu cuenta se cancela.`
          : `Pagado hasta el ${fechaSuscripcion(cuenta.periodo_fin)}.${proximo ? ` Próximo cobro: ${proximo} ese día.` : ' Se renueva solo.'}`
      case 'por_pagar':
        return `Tienes un cobro de ${pendiente || 'tu plan'} por pagar${cuenta.pago ? ` (${rangoPeriodo(cuenta.pago)})` : ''}. Págalo antes del ${fechaSuscripcion(cuenta.gracia_hasta)} o la cuenta se suspende.`
      case 'suspendida':
        return `Suspendida desde el ${fechaSuscripcion(cuenta.suspendida_at)}${cuenta.motivo ? ` · ${cuenta.motivo}` : ''}. Paga ${pendiente || 'tu plan'} y se reactiva al momento.`
      case 'cancelada':
        return `Cancelada desde el ${fechaSuscripcion(cuenta.cancelada_at)}. Paga un plan para volver a usar Belly.`
    }
  })()
  const puedeCambiarRenovacion = (cuenta.estado === 'activa' && !!cuenta.periodo_fin) || cuenta.estado === 'prueba'

  return (
    <div className="mt-1 space-y-2">
      {linea ? <p className="text-sm text-muted-foreground">{linea}</p> : null}
      {puedeCambiarRenovacion ? (
        <button
          type="button"
          disabled={renovacion.isPending}
          onClick={() => {
            if (cuenta.renovar !== false && !window.confirm('¿Cancelar la renovación? Sigues usando Belly hasta que termine tu periodo actual; después la cuenta se cierra.')) return
            renovacion.mutate(cuenta.renovar === false)
          }}
          className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
        >
          {cuenta.renovar === false ? 'Volver a activar la renovación' : 'Cancelar la renovación'}
        </button>
      ) : null}
    </div>
  )
}

function EstadoBadge({ cuenta }: { cuenta?: EstadoCuenta }) {
  if (cuenta?.estado === 'prueba') {
    return (
      <Badge className="border-primary/30 bg-primary/10 text-primary">
        <Clock />
        Prueba gratis · {quedanDias(cuenta.dias_restantes)}
      </Badge>
    )
  }
  if (cuenta?.estado === 'por_pagar') {
    return (
      <Badge className="border-amber-200 bg-amber-50 text-amber-800">
        <Wallet />
        Pago pendiente · {quedanDias(cuenta.dias_restantes)}
      </Badge>
    )
  }
  if (cuenta?.estado === 'suspendida' || cuenta?.estado === 'cancelada') {
    return (
      <Badge className="border-rose-200 bg-rose-50 text-rose-700">
        <Lock />
        {NOMBRE_ESTADO[cuenta.estado]}
      </Badge>
    )
  }
  if (cuenta?.estado === 'activa' && cuenta.renovar === false) {
    return (
      <Badge className="border-amber-200 bg-amber-50 text-amber-800">
        <CalendarX2 />
        Sin renovación
      </Badge>
    )
  }
  return (
    <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
      <CheckCircle2 />
      Activo
    </Badge>
  )
}

function BarraCupo({
  etiqueta,
  usado,
  tope,
  delay,
  reducir,
}: {
  etiqueta: string
  usado: number
  tope: number
  delay: number
  reducir: boolean
}) {
  const sinTope = tope <= 0
  const pct = sinTope ? 0 : Math.min(100, Math.round((usado / tope) * 100))
  const estado = sinTope ? 'ok' : usado > tope ? 'pasado' : usado / tope >= 0.8 ? 'cerca' : 'ok'
  const nota = sinTope
    ? 'Sin tope'
    : estado === 'pasado'
      ? 'Pasaste el límite'
      : usado === tope
        ? 'Completo'
        : estado === 'cerca'
          ? 'Queda poco'
          : `Te quedan ${(tope - usado).toLocaleString('es')}`

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{etiqueta}</span>
        <span className="tabular-nums">
          <span className="font-semibold">{usado.toLocaleString('es')}</span>
          <span className="text-muted-foreground"> de {sinTope ? '∞' : tope.toLocaleString('es')}</span>
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-muted">
        <motion.div
          className={cn(
            'h-full rounded-full',
            estado === 'pasado' ? 'bg-rose-500' : estado === 'cerca' ? 'bg-amber-500' : 'bg-emerald-500',
          )}
          initial={reducir ? false : { width: 0 }}
          animate={{ width: `${sinTope ? 4 : pct}%` }}
          transition={{ delay: delay + 0.15, duration: 0.7, ease: EASE }}
        />
      </div>
      <p
        className={cn(
          'text-xs',
          estado === 'pasado' ? 'font-medium text-rose-700' : estado === 'cerca' ? 'font-medium text-amber-800' : 'text-muted-foreground',
        )}
      >
        {nota}
      </p>
    </div>
  )
}

function etiqueta(estado: string) {
  if (estado === 'pagado') return 'Pagado'
  if (estado === 'vencido') return 'Vencido'
  if (estado === 'anulado') return 'Anulado'
  return 'Por pagar'
}

function fechaCorta(valor: string) {
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) {
    return valor
  }
  return fecha.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
}
