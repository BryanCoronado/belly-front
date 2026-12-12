import type { EstadoCuenta } from '@/sesion'
import { dinero } from '@/lib/adicionales'
import { montoProximo, rangoPeriodo } from '@/lib/suscripcion'

export const WHATSAPP_VENTAS = '51917080235'
export const TELEFONO_BELLY = '+51 917 080 235'
export const COMUNIDAD_WHATSAPP = 'https://chat.whatsapp.com/G8MFNG3zZnO5Wmc8W2g0aS'

export function enlaceVentas(texto?: string) {
  const base = `https://wa.me/${WHATSAPP_VENTAS}`
  return texto ? `${base}?text=${encodeURIComponent(texto)}` : base
}

export function montoPendiente(cuenta?: EstadoCuenta | null) {
  const pago = cuenta?.pago
  if (!pago) return ''
  return dinero(pago.monto_local ?? pago.monto, pago.moneda_local ?? pago.moneda, 2)
}

export function mensajePago(empresa: string, cuenta?: EstadoCuenta | null) {
  const monto = montoPendiente(cuenta) || montoProximo(cuenta)
  const periodo = cuenta?.pago ? rangoPeriodo(cuenta.pago) : ''
  return [
    `Hola Belly, quiero pagar la cuenta de *${empresa}*.`,
    monto ? `Monto: *${monto}*${periodo ? ` (${periodo})` : ''}` : '',
    '¿Cómo les pago?',
  ]
    .filter(Boolean)
    .join('\n')
}
