import { Check, MessageCircle, Minus, Plus, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import type { AdicionalBelly, CampoAdicional, CuentaEmpresa, PlanBelly } from '@/api'
import { TarjetaPlan } from '@/components/TarjetaPlan'
import { Button } from '@/components/ui/button'
import { campoAdicional, dinero, precioAdicional, queSuma } from '@/lib/adicionales'
import { cn } from '@/lib/utils'
import { enlaceVentas } from '@/lib/ventas'
import { leerSesion } from '@/sesion'

const EASE = [0.22, 1, 0.36, 1] as const

type Cantidades = Record<number, number>

const CUPOS: { campo: Exclude<CampoAdicional, 'incluye_agente_ia'>; etiqueta: string }[] = [
  { campo: 'max_personas', etiqueta: 'Personas en la empresa' },
  { campo: 'max_conversaciones', etiqueta: 'Chats al mes' },
  { campo: 'max_numeros', etiqueta: 'Números de WhatsApp' },
  { campo: 'max_flujos', etiqueta: 'Flujos automáticos' },
  { campo: 'max_equipos', etiqueta: 'Grupos' },
  { campo: 'max_envios', etiqueta: 'Campañas masivas al mes' },
]

export function ArmaTuPlan({ cuenta }: { cuenta: CuentaEmpresa }) {
  const reducir = useReducedMotion()
  const planes = cuenta.planes ?? []
  const adicionales = cuenta.adicionales ?? []
  const [clave, setClave] = useState(cuenta.plan.clave)
  const [cantidades, setCantidades] = useState<Cantidades>(() => cantidadesIniciales(adicionales))

  const plan = planes.find((item) => item.clave === clave) ?? planes[0]
  if (!plan) {
    return null
  }

  const moneda = plan.moneda_local ?? plan.moneda ?? 'PEN'
  const montoPlan = plan.precio_local ?? plan.precio_mensual
  const elegidos = adicionales.filter((item) => (cantidades[item.id] ?? 0) > 0)
  const montoAdicionales = elegidos.reduce((suma, item) => suma + precioAdicional(item).monto * cantidades[item.id], 0)
  const total = montoPlan + montoAdicionales
  const cambio = clave !== cuenta.plan.clave || adicionales.some((item) => (cantidades[item.id] ?? 0) !== (item.contratado ?? 0))

  function elegirPlan(siguiente: PlanBelly) {
    setClave(siguiente.clave)
    setCantidades((previas) => {
      const limpias: Cantidades = {}
      for (const item of adicionales) {
        if (aplica(item, siguiente)) limpias[item.id] = previas[item.id] ?? 0
      }
      return limpias
    })
  }

  function cambiarCantidad(item: AdicionalBelly, cantidad: number) {
    const tope = item.maximo > 0 ? item.maximo : Infinity
    setCantidades((previas) => ({ ...previas, [item.id]: Math.max(0, Math.min(tope, cantidad)) }))
  }

  function restablecer() {
    setClave(cuenta.plan.clave)
    setCantidades(cantidadesIniciales(adicionales))
  }

  function pedir() {
    const texto = mensajePedido({ cuenta, plan, elegidos, cantidades, total, moneda })
    window.open(enlaceVentas(texto), '_blank', 'noopener')
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-heading text-xl font-bold tracking-[-0.03em]">Arma tu plan</h2>
        <p className="text-sm text-muted-foreground">
          Elige un plan, suma lo que te falta y pídelo por WhatsApp. Nada se cobra hasta que lo confirmemos contigo.
        </p>
      </div>

      <Paso numero={1} titulo="Elige tu plan" texto="Toca el plan que quieres. Cada uno muestra todo lo que trae.">
        <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-4">
          {planes.map((item, indice) => {
            const elegido = item.clave === plan.clave
            return (
              <TarjetaPlan
                key={item.id}
                plan={item}
                indice={indice}
                mostrarCupos
                actual={item.clave === cuenta.plan.clave}
                seleccionado={elegido}
                acciones={
                  <Button className="w-full" variant={elegido ? 'default' : 'outline'} onClick={() => elegirPlan(item)}>
                    {elegido ? (
                      <>
                        <Check />
                        Elegido
                      </>
                    ) : (
                      'Elegir este plan'
                    )}
                  </Button>
                }
              />
            )
          })}
        </div>
      </Paso>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Paso
            numero={2}
            titulo={`Suma a ${plan.nombre} lo que te falta`}
            texto="Opcional. Cada adicional se cobra al mes junto con el plan."
          >
            {adicionales.length === 0 ? (
              <p className="superficie p-5 text-sm text-muted-foreground">Por ahora no hay adicionales disponibles.</p>
            ) : (
              <ul className="superficie divide-y overflow-hidden">
                {adicionales.map((item, indice) => (
                  <FilaAdicional
                    key={item.id}
                    item={item}
                    plan={plan}
                    cantidad={cantidades[item.id] ?? 0}
                    indice={indice}
                    reducir={!!reducir}
                    onCambiar={(cantidad) => cambiarCantidad(item, cantidad)}
                  />
                ))}
              </ul>
            )}
          </Paso>
        </div>

        <div className="lg:col-span-5">
          <Paso numero={3} titulo="Revisa y pídelo" texto="Te llega a nuestro WhatsApp con todo el detalle.">
            <motion.aside
              className="superficie flex flex-col gap-5 p-5 lg:sticky lg:top-4"
              initial={reducir ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              <div className="grid gap-2 text-sm">
                <div className="flex items-center justify-between gap-3 font-medium">
                  <span>Plan {plan.nombre}</span>
                  <span className="tabular-nums">{montoPlan ? dinero(montoPlan, moneda, 2) : 'Gratis'}</span>
                </div>
                <AnimatePresence initial={false}>
                  {elegidos.map((item) => {
                    const precio = precioAdicional(item)
                    return (
                      <motion.div
                        key={item.id}
                        className="flex items-center justify-between gap-3 overflow-hidden text-muted-foreground"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25, ease: EASE }}
                      >
                        <span className="truncate">
                          + {cantidades[item.id]} × {item.nombre}
                        </span>
                        <span className="tabular-nums">{dinero(precio.monto * cantidades[item.id], precio.moneda, 2)}</span>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>

              <div className="flex items-end justify-between gap-3 border-t pt-4">
                <span className="text-sm font-medium">Total al mes</span>
                <motion.span
                  key={total}
                  className="font-heading text-3xl font-bold tracking-[-0.04em] tabular-nums"
                  initial={reducir ? false : { scale: 0.92, opacity: 0.4 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  {total ? dinero(total, moneda, 2) : 'Gratis'}
                </motion.span>
              </div>

              <div className="space-y-2 rounded-xl bg-muted/60 p-3">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Quedarías con</p>
                <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                  {cuposFinales(plan, adicionales, cantidades).map((cupo) => (
                    <li key={cupo.etiqueta} className="flex flex-col">
                      <span className="font-semibold tabular-nums">{cupo.valor}</span>
                      <span className="text-xs text-muted-foreground">{cupo.etiqueta}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button size="lg" className="w-full bg-[#25D366] text-white hover:bg-[#1ebe5b]" onClick={pedir}>
                <MessageCircle className="size-5" />
                Pedir por WhatsApp
              </Button>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">Los mensajes de WhatsApp los cobra Meta aparte.</p>
                {cambio ? (
                  <Button size="sm" variant="ghost" onClick={restablecer}>
                    <RotateCcw className="size-3.5" />
                    Deshacer
                  </Button>
                ) : null}
              </div>
            </motion.aside>
          </Paso>
        </div>
      </div>
    </section>
  )
}

function Paso({ numero, titulo, texto, children }: { numero: number; titulo: string; texto: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {numero}
        </span>
        <div>
          <h3 className="font-semibold leading-7">{titulo}</h3>
          <p className="text-sm text-muted-foreground">{texto}</p>
        </div>
      </div>
      {children}
    </div>
  )
}

function FilaAdicional({
  item,
  plan,
  cantidad,
  indice,
  reducir,
  onCambiar,
}: {
  item: AdicionalBelly
  plan: PlanBelly
  cantidad: number
  indice: number
  reducir: boolean
  onCambiar: (cantidad: number) => void
}) {
  const Icono = campoAdicional(item.campo).icono
  const precio = precioAdicional(item)
  const activo = cantidad > 0
  const unico = item.maximo === 1
  const lleno = item.maximo > 0 && cantidad >= item.maximo
  const disponible = aplica(item, plan)

  return (
    <motion.li
      className={cn('flex flex-wrap items-center gap-3 p-4 transition-colors sm:flex-nowrap', activo && 'bg-primary/5', !disponible && 'opacity-60')}
      initial={reducir ? false : { opacity: 0, x: -10 }}
      animate={{ opacity: disponible ? 1 : 0.6, x: 0 }}
      transition={{ delay: indice * 0.04, duration: 0.3, ease: EASE }}
    >
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
          activo ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary',
        )}
      >
        <Icono className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium leading-5">{item.nombre}</p>
        <p className="text-xs text-muted-foreground">
          {disponible ? `${queSuma(item)} · ${dinero(precio.monto, precio.moneda, 2)} al mes` : motivoNoAplica(item, plan)}
        </p>
      </div>

      {!disponible ? null : unico ? (
        <Button size="sm" variant={activo ? 'outline' : 'default'} onClick={() => onCambiar(activo ? 0 : 1)}>
          {activo ? 'Quitar' : 'Agregar'}
        </Button>
      ) : (
        <div className="flex items-center gap-1 rounded-full border bg-background p-0.5">
          <Button
            size="icon"
            variant="ghost"
            className="size-8 rounded-full"
            aria-label={`Quitar ${item.nombre}`}
            disabled={cantidad === 0}
            onClick={() => onCambiar(cantidad - 1)}
          >
            <Minus className="size-4" />
          </Button>
          <motion.span
            key={cantidad}
            className="w-7 text-center text-sm font-semibold tabular-nums"
            initial={reducir ? false : { y: -6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            {cantidad}
          </motion.span>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 rounded-full"
            aria-label={`Sumar ${item.nombre}`}
            disabled={lleno}
            onClick={() => onCambiar(cantidad + 1)}
          >
            <Plus className="size-4" />
          </Button>
        </div>
      )}
    </motion.li>
  )
}

function aplica(item: AdicionalBelly, plan: PlanBelly) {
  if (item.campo === 'incluye_agente_ia') return !plan.incluye_agente_ia
  return plan[item.campo] > 0
}

function motivoNoAplica(item: AdicionalBelly, plan: PlanBelly) {
  if (item.campo === 'incluye_agente_ia') return `${plan.nombre} ya trae el asistente IA`
  return `${plan.nombre} ya lo trae sin tope`
}

function cantidadesIniciales(adicionales: AdicionalBelly[]): Cantidades {
  const mapa: Cantidades = {}
  for (const item of adicionales) {
    if ((item.contratado ?? 0) > 0) mapa[item.id] = item.contratado ?? 0
  }
  return mapa
}

function cuposFinales(plan: PlanBelly, adicionales: AdicionalBelly[], cantidades: Cantidades) {
  const extra = (campo: CampoAdicional) =>
    adicionales
      .filter((item) => item.campo === campo)
      .reduce((suma, item) => suma + item.cantidad * (cantidades[item.id] ?? 0), 0)

  const cupos = CUPOS.map(({ campo, etiqueta }) => {
    const base = plan[campo]
    return { etiqueta, valor: base > 0 ? (base + extra(campo)).toLocaleString('es') : 'Sin tope' }
  })
  const ia = plan.incluye_agente_ia || extra('incluye_agente_ia') > 0
  const detalle = [
    { etiqueta: 'Personas en cada grupo', valor: topeTexto(plan.max_personas_equipo) },
    { etiqueta: 'Plantillas de Meta', valor: topeTexto(plan.max_plantillas) },
    { etiqueta: 'Productos', valor: topeTexto(plan.max_productos) },
    { etiqueta: 'Familias', valor: topeTexto(plan.max_familias) },
    { etiqueta: 'Respuestas rápidas', valor: topeTexto(plan.max_respuestas) },
  ]
  return [...cupos, ...detalle, { etiqueta: 'Asistente IA', valor: ia ? 'Sí' : 'No' }]
}

function topeTexto(valor: number | undefined) {
  return valor && valor > 0 ? valor.toLocaleString('es') : 'Sin tope'
}

function mensajePedido({
  cuenta,
  plan,
  elegidos,
  cantidades,
  total,
  moneda,
}: {
  cuenta: CuentaEmpresa
  plan: PlanBelly
  elegidos: AdicionalBelly[]
  cantidades: Cantidades
  total: number
  moneda: string
}) {
  const usuario = leerSesion()?.usuario
  const empresa = usuario?.empresa_nombre || usuario?.empresa || 'mi empresa'
  const montoPlan = plan.precio_local ?? plan.precio_mensual
  const lineas = [
    `Hola Belly, quiero este plan para *${empresa}*:`,
    '',
    `*Plan ${plan.nombre}*: ${montoPlan ? `${dinero(montoPlan, moneda, 2)} al mes` : 'Gratis'}`,
  ]

  if (elegidos.length > 0) {
    lineas.push('', '*Adicionales*')
    for (const item of elegidos) {
      const precio = precioAdicional(item)
      lineas.push(`• ${cantidades[item.id]} × ${item.nombre} (${queSuma(item)}): ${dinero(precio.monto * cantidades[item.id], precio.moneda, 2)}`)
    }
  }

  lineas.push('', `*Total: ${total ? dinero(total, moneda, 2) : 'Gratis'} al mes*`, '', '*Quedaría con*')
  for (const cupo of cuposFinales(plan, cuenta.adicionales ?? [], cantidades)) {
    lineas.push(`• ${cupo.etiqueta}: ${cupo.valor}`)
  }

  lineas.push('', `Hoy tengo el plan ${cuenta.plan.nombre}.`)
  if (usuario?.usuario) {
    lineas.push(`Mi usuario: ${usuario.usuario}`)
  }

  return lineas.join('\n')
}
