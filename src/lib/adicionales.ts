import {
  Bot,
  FileText,
  FolderTree,
  MessageCircle,
  Package,
  Send,
  Smartphone,
  Sparkles,
  UserPlus,
  Users,
  UsersRound,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { AdicionalBelly, CampoAdicional, ModulosPlan, PlanBelly } from '@/api'

export type CampoLimite = Exclude<CampoAdicional, 'incluye_agente_ia'>

/** Todos los límites del plan, en el orden en que se muestran. modulo: el tope solo cuenta si el plan trae ese módulo. */
export const LIMITES_PLAN: { valor: CampoLimite; etiqueta: string; unidad: string; icono: LucideIcon; modulo?: keyof ModulosPlan }[] = [
  { valor: 'max_personas', etiqueta: 'Personas en la empresa', unidad: 'persona', icono: UserPlus },
  { valor: 'max_personas_equipo', etiqueta: 'Personas en cada grupo', unidad: 'persona por grupo', icono: UsersRound, modulo: 'reparto' },
  { valor: 'max_equipos', etiqueta: 'Grupos de atención', unidad: 'grupo', icono: Users, modulo: 'reparto' },
  { valor: 'max_conversaciones', etiqueta: 'Chats al mes', unidad: 'chats', icono: MessageCircle },
  { valor: 'max_numeros', etiqueta: 'Números de WhatsApp', unidad: 'número', icono: Smartphone },
  { valor: 'max_flujos', etiqueta: 'Flujos automáticos', unidad: 'flujos', icono: Bot },
  { valor: 'max_envios', etiqueta: 'Campañas masivas al mes', unidad: 'campañas', icono: Send, modulo: 'envios' },
  { valor: 'max_plantillas', etiqueta: 'Plantillas de Meta', unidad: 'plantillas', icono: FileText },
  { valor: 'max_respuestas', etiqueta: 'Respuestas rápidas', unidad: 'respuestas', icono: Zap },
  { valor: 'max_productos', etiqueta: 'Productos', unidad: 'productos', icono: Package, modulo: 'catalogo' },
  { valor: 'max_familias', etiqueta: 'Familias del catálogo', unidad: 'familias', icono: FolderTree, modulo: 'catalogo' },
]

/** El plan trae el módulo del que depende este tope (o no depende de ninguno). */
export function limiteIncluido(plan: PlanBelly, campo: CampoLimite): boolean {
  const modulo = LIMITES_PLAN.find((item) => item.valor === campo)?.modulo
  return !modulo || !plan.modulos || plan.modulos[modulo] !== false
}

/** «No incluye», «Sin tope» o el número. */
export function textoLimite(plan: PlanBelly, campo: CampoLimite, extra = 0): string {
  if (!limiteIncluido(plan, campo)) return 'No incluye'
  const tope = plan[campo] ?? 0
  return tope > 0 ? (tope + extra).toLocaleString('es') : 'Sin tope'
}

export const CAMPOS_ADICIONAL: { valor: CampoAdicional; etiqueta: string; unidad: string; icono: LucideIcon }[] = [
  ...LIMITES_PLAN,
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
  if (item.campo === 'incluye_agente_ia') return 'Activa el asistente IA con el reparto de chats'
  const [primera, ...resto] = campoAdicional(item.campo).unidad.split(' ')
  const palabra = item.cantidad > 1 && !primera.endsWith('s') ? `${primera}s` : primera
  return `+${item.cantidad.toLocaleString('es')} ${[palabra, ...resto].join(' ')}`
}
