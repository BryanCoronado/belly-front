import { dinero } from '@/lib/adicionales'
import type { EstadoCuenta, EstadoSuscripcion } from '@/sesion'

export const NOMBRE_ESTADO: Record<EstadoSuscripcion, string> = {
  prueba: 'Prueba gratis',
  activa: 'Activa',
  por_pagar: 'Pago pendiente',
  suspendida: 'Suspendida',
  cancelada: 'Cancelada',
}

/** «12 de diciembre» (con año si no es el actual). */
export function fechaSuscripcion(valor?: string | null): string {
  if (!valor) return '—'
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) return valor
  const mismoAnio = fecha.getFullYear() === new Date().getFullYear()
  return fecha.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', ...(mismoAnio ? {} : { year: 'numeric' }) })
}

/** «4 dic – 4 ene» para el periodo que cubre un cobro; si no lo tiene, el mes. */
export function rangoPeriodo(pago: { periodo: string; periodo_inicio?: string | null; periodo_fin?: string | null }): string {
  if (!pago.periodo_inicio || !pago.periodo_fin) return pago.periodo
  return `${fechaCorta(pago.periodo_inicio)} – ${fechaCorta(pago.periodo_fin)}`
}

export function montoProximo(cuenta?: EstadoCuenta | null): string {
  const proximo = cuenta?.proximo_cobro
  if (!proximo) return ''
  return dinero(proximo.monto_local ?? proximo.monto, proximo.moneda_local ?? proximo.moneda, 2)
}

export function quedanDias(dias: number): string {
  return dias === 1 ? 'queda 1 día' : `quedan ${dias} días`
}

function fechaCorta(valor: string): string {
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) return valor
  const mismoAnio = fecha.getFullYear() === new Date().getFullYear()
  return fecha.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', ...(mismoAnio ? {} : { year: '2-digit' }) })
}
