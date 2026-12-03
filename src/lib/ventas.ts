import type { EstadoCuenta } from '@/sesion'
import { dinero } from '@/lib/adicionales'

const WHATSAPP_VENTAS = '51917080235'

export function enlaceVentas(texto: string) {
  return `https://wa.me/${WHATSAPP_VENTAS}?text=${encodeURIComponent(texto)}`
}

export function montoPendiente(cuenta?: EstadoCuenta | null) {
  const pago = cuenta?.pago
  if (!pago) return ''
  return dinero(pago.monto_local ?? pago.monto, pago.moneda_local ?? pago.moneda, 2)
}

export function mensajePago(empresa: string, cuenta?: EstadoCuenta | null) {
  const monto = montoPendiente(cuenta)
  const periodo = cuenta?.pago?.periodo
  return [
    `Hola Belly, quiero pagar la cuenta de *${empresa}*.`,
    monto ? `Monto: *${monto}*${periodo ? ` (mes ${periodo})` : ''}` : '',
    '¿Cómo les pago?',
  ]
    .filter(Boolean)
    .join('\n')
}
