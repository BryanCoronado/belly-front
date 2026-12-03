import { Clock, Lock, MessageCircle, Wallet } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { enlaceVentas, mensajePago, montoPendiente } from '@/lib/ventas'
import { esAdministrador, type UsuarioSesion } from '@/sesion'

const EASE = [0.22, 1, 0.36, 1] as const

/** Franja fija arriba: días de prueba, pago pendiente o cuenta pausada. */
export function AvisoCuenta({ usuario, ruta }: { usuario: UsuarioSesion; ruta: string }) {
  const cuenta = usuario.cuenta
  const admin = esAdministrador(usuario)
  const empresa = usuario.empresa_nombre || usuario.empresa
  const visible = cuenta && cuenta.estado !== 'activa'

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
              cuenta.estado === 'por_pagar' && 'border-amber-200 bg-amber-50 text-amber-900',
              cuenta.estado === 'vencida' && 'border-rose-200 bg-rose-50 text-rose-800',
            )}
          >
            {cuenta.estado === 'prueba' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" />
                  Estás probando Belly gratis · te {cuenta.dias_restantes === 1 ? 'queda 1 día' : `quedan ${cuenta.dias_restantes} días`}
                </span>
                {admin && ruta !== '/cuenta' ? (
                  <Link to="/cuenta" className="font-semibold underline-offset-2 hover:underline">
                    Elegir mi plan
                  </Link>
                ) : null}
              </>
            ) : cuenta.estado === 'por_pagar' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="size-4" />
                  Tienes un pago pendiente{montoPendiente(cuenta) ? ` de ${montoPendiente(cuenta)}` : ''}
                  {cuenta.pago?.vencimiento ? ` · vence el ${fecha(cuenta.pago.vencimiento)}` : ''}
                </span>
                {admin ? <BotonPagar empresa={empresa} usuario={usuario} /> : null}
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Lock className="size-4" />
                  Tu cuenta está pausada por un pago pendiente. Los chats siguen llegando y te esperan.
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

/** Lo que ve un asesor cuando la cuenta de su empresa está pausada. */
export function CuentaPausada({ usuario }: { usuario: UsuarioSesion }) {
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
        <h1 className="font-heading text-2xl font-bold tracking-[-0.03em]">La cuenta está pausada</h1>
        <p className="text-sm text-muted-foreground">
          {usuario.empresa_nombre || usuario.empresa} tiene un pago pendiente. Avísale al administrador: en cuanto pague, vuelves a
          entrar. Los chats de tus clientes siguen llegando.
        </p>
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

function fecha(valor: string) {
  const dia = new Date(`${valor.slice(0, 10)}T12:00:00`)
  return Number.isNaN(dia.getTime()) ? valor : dia.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })
}
