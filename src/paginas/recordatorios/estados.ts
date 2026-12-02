import type { EstadoRecordatorio } from '@/api'

export const CLAVE_RECORDATORIOS = ['recordatorios'] as const

export const ESTADO_RECORDATORIO: Record<EstadoRecordatorio, { etiqueta: string; clase: string }> = {
  programado: { etiqueta: 'Programado', clase: 'bg-amber-50 text-amber-800' },
  enviando: { etiqueta: 'Enviando', clase: 'bg-sky-50 text-sky-800' },
  terminado: { etiqueta: 'Enviado', clase: 'bg-emerald-50 text-emerald-800' },
  cancelado: { etiqueta: 'Cancelado', clase: 'bg-zinc-100 text-zinc-600' },
  fallido: { etiqueta: 'Falló', clase: 'bg-rose-50 text-rose-800' },
}

export const ETIQUETA_RECURRENCIA = {
  una_vez: 'Una vez',
  diario: 'Diario',
  semanal: 'Semanal',
} as const

export function fechaRecordatorio(valor: string | null | undefined): string {
  if (!valor) return '—'
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) return valor
  return fecha.toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
