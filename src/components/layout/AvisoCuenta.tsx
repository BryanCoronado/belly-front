import { CalendarX2, Clock, Lock, MessageCircle, Wallet } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { fechaSuscripcion, quedanDias } from '@/lib/suscripcion'
import { enlaceVentas, mensajePago, montoPendiente } from '@/lib/ventas'
import { cerrarSesion, cuentaBloqueada, esAdministrador, type UsuarioSesion } from '@/sesion'

const EASE = [0.22, 1, 0.36, 1] as const

/** Franja fija arriba: días de prueba, pago pendiente, renovación apagada o cuenta suspendida. */
export function AvisoCuenta({ usuario, ruta }: { usuario: UsuarioSesion; ruta: string }) {
  const cuenta = usuario.cuenta
  const admin = esAdministrador(usuario)
  const empresa = usuario.empresa_nombre || usuario.empresa
  const terminaSinRenovar = cuenta?.estado === 'activa' && cuenta.renovar === false && !!cuenta.periodo_fin
  const visible = !!cuenta && (cuenta.estado !== 'activa' || (terminaSinRenovar && admin))

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="shrink-0 overflow-hidden"
        >
          <div
            className={cn(
              'flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b px-4 py-2 text-center text-sm',
              cuenta.estado === 'prueba' && 'border-primary/20 bg-primary/10 text-primary',
              (cuenta.estado === 'por_pagar' || terminaSinRenovar) && 'border-amber-200 bg-amber-50 text-amber-900',
              cuentaBloqueada(cuenta) && 'border-rose-200 bg-rose-50 text-rose-800',
            )}
          >
            {cuenta.estado === 'prueba' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" />
                  Estás probando Belly gratis · te {quedanDias(cuenta.dias_restantes)}
                </span>
                {admin && ruta !== '/cuenta' ? (
                  <Link to="/cuenta" className="font-semibold underline-offset-2 hover:underline">
                    Ver mi plan
                  </Link>
                ) : null}
              </>
            ) : cuenta.estado === 'por_pagar' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="size-4" />
                  Tienes un pago pendiente{montoPendiente(cuenta) ? ` de ${montoPendiente(cuenta)}` : ''}
                  {cuenta.gracia_hasta ? ` · págalo antes del ${fechaSuscripcion(cuenta.gracia_hasta)} para que tu cuenta no se suspenda` : ''}
                </span>
                {admin ? <BotonPagar empresa={empresa} usuario={usuario} /> : null}
              </>
            ) : terminaSinRenovar ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarX2 className="size-4" />
                  Cancelaste la renovación · tu plan termina el {fechaSuscripcion(cuenta.periodo_fin)}
                </span>
                {ruta !== '/cuenta' ? (
                  <Link to="/cuenta" className="font-semibold underline-offset-2 hover:underline">
                    Seguir con mi plan
                  </Link>
                ) : null}
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Lock className="size-4" />
                  {cuenta.estado === 'cancelada'
                    ? 'Tu suscripción está cancelada. Paga un plan para volver a usar Belly.'
                    : 'Tu cuenta está suspendida por falta de pago. Tu equipo no puede entrar hasta que pagues.'}{' '}
                  Los chats siguen llegando y te esperan.
                </span>
                {admin ? <BotonPagar empresa={empresa} usuario={usuario} /> : null}
              </>
            )}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

/** Lo que ve un asesor si su empresa queda suspendida mientras tenía la sesión abierta. */
export function CuentaPausada({ usuario }: { usuario: UsuarioSesion }) {
  const cancelada = usuario.cuenta?.estado === 'cancelada'

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-6">
      <motion.div
        className="superficie max-w-md space-y-4 p-8 text-center"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE }}
      >
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <Lock className="size-7" />
        </span>
        <h1 className="font-heading text-2xl font-bold tracking-[-0.03em]">
          {cancelada ? 'La suscripción está cancelada' : 'La cuenta está suspendida'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {usuario.empresa_nombre || usuario.empresa} {cancelada ? 'ya no tiene un plan activo' : 'tiene un pago pendiente'}. Avísale al
          administrador: en cuanto pague, vuelves a entrar. Los chats de tus clientes siguen llegando.
        </p>
        <button
          type="button"
          className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => {
            cerrarSesion()
            window.location.replace('/')
          }}
        >
          Cerrar sesión
        </button>
      </motion.div>
    </div>
  )
}

function BotonPagar({ empresa, usuario }: { empresa: string; usuario: UsuarioSesion }) {
  return (
    <a
      href={enlaceVentas(mensajePago(empresa, usuario.cuenta))}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1 text-xs font-semibold text-white hover:bg-[#1ebe5b]"
    >
      <MessageCircle className="size-3.5" />
      Pagar por WhatsApp
    </a>
  )
}
