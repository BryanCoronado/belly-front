import {
  Bell,
  Building2,
  Calendar,
  Check,
  Contact,
  Eye,
  Gift,
  Handshake,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  MessageCircle,
  Package,
  Shuffle,
  Smartphone,
  Sparkles,
  Store,
  Users,
  Webhook,
  Workflow,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import type { PlanBelly } from '@/api'
import { Badge } from '@/components/ui/badge'
import { LIMITES_PLAN, textoLimite } from '@/lib/adicionales'
import { MODULOS } from '@/lib/modulosPlan'
import { cn } from '@/lib/utils'

const EASE = [0.22, 1, 0.36, 1] as const

function esPlanDestacado(plan: PlanBelly) {
  return plan.clave === 'base'
}

export function TarjetaPlan({
  plan,
  actual = false,
  acciones,
  mostrarCupos = false,
  seleccionado = false,
  indice = 0,
}: {
  plan: PlanBelly
  actual?: boolean
  acciones?: ReactNode
  mostrarCupos?: boolean
  seleccionado?: boolean
  indice?: number
}) {
  const reducir = useReducedMotion()
  const destacado = esPlanDestacado(plan)
  const monto = plan.precio_local ?? plan.precio_mensual
  const moneda = plan.moneda_local ?? plan.moneda ?? 'PEN'
  const sellos = [
    actual ? 'tu-plan' : '',
    destacado ? 'elegido' : '',
    plan.colaborador ? 'colaborador' : plan.activo === false ? 'oculto' : '',
  ].filter(Boolean)

  return (
    <motion.article
      className={cn(
        'superficie relative flex h-full flex-col overflow-hidden',
        destacado && 'border-primary ring-1 ring-primary',
        actual && !destacado && 'border-emerald-300',
        seleccionado && 'border-primary ring-2 ring-primary shadow-lg shadow-primary/15',
      )}
      initial={reducir ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: indice * 0.08, duration: 0.45, ease: EASE }}
      whileHover={reducir ? undefined : { y: -6 }}
    >
      <div className={cn('h-1.5 w-full', franja(plan.clave, destacado))} />

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <motion.span
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-2xl',
              destacado ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary',
            )}
            initial={reducir ? false : { scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: indice * 0.08 + 0.12, duration: 0.35, ease: EASE }}
          >
            <IconoPlan clave={plan.clave} />
          </motion.span>
          <div className="min-w-0 space-y-1">
            <h3 className="font-heading text-xl font-bold tracking-[-0.03em]">{plan.nombre}</h3>
            <p className="text-sm text-muted-foreground">{plan.descripcion}</p>
          </div>
        </div>

        {sellos.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {sellos.includes('tu-plan') ? (
              <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Tu plan</Badge>
            ) : null}
            {sellos.includes('elegido') ? <Badge>El más elegido</Badge> : null}
            {sellos.includes('oculto') ? <Badge variant="outline">Oculto</Badge> : null}
            {sellos.includes('colaborador') ? <Badge className="border-violet-200 bg-violet-50 text-violet-700">Solo lo asignas tú · sin cobro</Badge> : null}
          </div>
        ) : null}

        <div>
          <p className="font-heading text-3xl font-bold tracking-[-0.04em]">
            {monto ? dinero(monto, moneda) : 'Gratis'}
            <span className="text-sm font-medium text-muted-foreground"> / mes</span>
          </p>
          {plan.moneda_local && plan.moneda_local !== (plan.moneda || 'PEN') ? (
            <p className="text-xs text-muted-foreground">Guardado en {plan.moneda || 'PEN'}: {dinero(plan.precio_mensual, plan.moneda || 'PEN')}</p>
          ) : null}
        </div>

        <ul className="grid flex-1 gap-2">
          {(plan.incluye ?? []).map((item, i) => {
            const IconoItem = iconoBeneficio(item)
            return (
              <motion.li
                key={item}
                className="flex items-start gap-2.5 text-sm"
                initial={reducir ? false : { opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: indice * 0.08 + 0.16 + i * 0.045, duration: 0.3, ease: EASE }}
              >
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <IconoItem className="size-3.5" />
                </span>
                <span className="leading-5">{item}</span>
              </motion.li>
            )
          })}
        </ul>

        {mostrarCupos ? (
          <div className="space-y-2 rounded-xl bg-muted/50 p-3">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Límites del plan</p>
            <ul className="grid gap-1.5 text-xs">
              {LIMITES_PLAN.map(({ valor, etiqueta, icono: Icono }) => {
                const texto = textoLimite(plan, valor)
                return (
                  <li key={valor} className={cn('flex items-center gap-2', texto === 'No incluye' && 'opacity-50')}>
                    <Icono className="size-3.5 shrink-0 text-primary" />
                    <span className="flex-1 text-muted-foreground">{etiqueta}</span>
                    <span className="font-semibold tabular-nums">{texto}</span>
                  </li>
                )
              })}
            </ul>
            {plan.modulos ? (
              <div className="flex flex-wrap gap-1 border-t pt-2">
                {MODULOS.map((modulo) => (
                  <span
                    key={modulo.id}
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px]',
                      plan.modulos?.[modulo.id] ? 'bg-primary/10 font-medium text-primary' : 'bg-muted text-muted-foreground line-through',
                    )}
                  >
                    {modulo.titulo}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {acciones ? <div className="mt-auto flex gap-2 pt-1">{acciones}</div> : null}
      </div>
    </motion.article>
  )
}

function IconoPlan({ clave }: { clave: string }) {
  if (clave === 'gratis') return <Gift className="size-5" />
  if (clave === 'base') return <Store className="size-5" />
  if (clave === 'pro') return <Users className="size-5" />
  if (clave === 'empresa') return <Building2 className="size-5" />
  if (clave === 'colaborador') return <Handshake className="size-5" />
  return <Sparkles className="size-5" />
}

function franja(clave: string, destacado: boolean) {
  if (destacado || clave === 'base') return 'bg-primary'
  if (clave === 'pro') return 'bg-[#53bdeb]'
  if (clave === 'empresa') return 'bg-[#027eb5]'
  if (clave === 'colaborador') return 'bg-violet-500'
  return 'bg-emerald-300'
}

function iconoBeneficio(texto: string): LucideIcon {
  const t = texto.toLowerCase()
  if (t.startsWith('todo lo de')) return Layers
  if (/\bia\b/.test(t) || t.includes('asistente')) return Sparkles
  if (t.includes('app ') || t.includes('celular')) return Smartphone
  if (t.includes('tienda') || t.includes('catálogo') || t.includes('catalogo') || t.includes('qr') || t.includes('carrito')) return Store
  if (t.includes('producto')) return Package
  if (t.includes('reparto')) return Shuffle
  if (t.includes('supervis')) return Eye
  if (t.includes('dashboard')) return LayoutDashboard
  if (t.includes('respuestas rápidas')) return Zap
  if (t.includes('cita')) return Calendar
  if (t.includes('recordatorio')) return Bell
  if (t.includes('campaña') || t.includes('envío') || t.includes('envio')) return Megaphone
  if (t.includes('número') || t.includes('numero')) return Smartphone
  if (t.includes('flujo')) return Workflow
  if (t.includes('whatsapp') || t.includes('bandeja')) return MessageCircle
  if (t.includes('webhook')) return Webhook
  if (t.includes('persona') || t.includes('equipo')) return Users
  if (t.includes('sede')) return Building2
  if (t.includes('cliente') || t.includes('chat')) return Contact
  if (t.includes('acompañ')) return LifeBuoy
  return Check
}

function dinero(monto: number, moneda: string) {
  const codigo = (moneda || 'PEN').toUpperCase()
  try {
    return new Intl.NumberFormat('es', { style: 'currency', currency: codigo, maximumFractionDigits: 0 }).format(monto)
  } catch {
    return `${codigo} ${monto}`
  }
}
