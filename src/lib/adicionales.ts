import { Bot, MessageCircle, Send, Smartphone, Sparkles, UserPlus, Users, type LucideIcon } from 'lucide-react'
import type { AdicionalBelly, CampoAdicional } from '@/api'

export const CAMPOS_ADICIONAL: { valor: CampoAdicional; etiqueta: string; unidad: string; icono: LucideIcon }[] = [
  { valor: 'max_numeros', etiqueta: 'Números de WhatsApp', unidad: 'número', icono: Smartphone },
  { valor: 'max_personas', etiqueta: 'Personas en el equipo', unidad: 'persona', icono: UserPlus },
  { valor: 'max_conversaciones', etiqueta: 'Chats al mes', unidad: 'chats', icono: MessageCircle },
  { valor: 'max_flujos', etiqueta: 'Flujos automáticos', unidad: 'flujos', icono: Bot },
  { valor: 'max_equipos', etiqueta: 'Equipos de atención', unidad: 'equipo', icono: Users },
  { valor: 'max_envios', etiqueta: 'Envíos masivos al mes', unidad: 'envíos', icono: Send },
  { valor: 'incluye_agente_ia', etiqueta: 'Asistente IA', unidad: 'activo', icono: Sparkles },
]

export function campoAdicional(campo: CampoAdicional) {
  return CAMPOS_ADICIONAL.find((item) => item.valor === campo) ?? CAMPOS_ADICIONAL[0]
}

export function precioAdicional(item: AdicionalBelly) {
  return {
    monto: item.precio_local ?? item.precio_mensual,
    moneda: item.moneda_local ?? item.moneda ?? 'PEN',
  }
}

export function dinero(monto: number, moneda: string, decimales = 0) {
  const codigo = (moneda || 'PEN').toUpperCase()
  try {
    return new Intl.NumberFormat('es', {
      style: 'currency',
      currency: codigo,
      minimumFractionDigits: 0,
      maximumFractionDigits: decimales,
    }).format(monto)
  } catch {
    return `${codigo} ${monto}`
  }
}

export function queSuma(item: AdicionalBelly) {
  if (item.campo === 'incluye_agente_ia') return 'Activa el asistente IA'
  const campo = campoAdicional(item.campo)
  return `+${item.cantidad.toLocaleString('es')} ${campo.unidad}${item.cantidad > 1 && !campo.unidad.endsWith('s') ? 's' : ''}`
}
