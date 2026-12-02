import type { EstadoCita } from '@/api'

export const CLAVE_CITAS = ['citas'] as const

export const ESTADO_CITA: Record<EstadoCita, { etiqueta: string; clase: string }> = {
  programada: { etiqueta: 'Programada', clase: 'bg-sky-50 text-sky-800' },
  confirmada: { etiqueta: 'Confirmada', clase: 'bg-emerald-50 text-emerald-800' },
  cancelada: { etiqueta: 'Cancelada', clase: 'bg-zinc-100 text-zinc-600' },
  cumplida: { etiqueta: 'Cumplida', clase: 'bg-violet-50 text-violet-800' },
  no_asistio: { etiqueta: 'No asistió', clase: 'bg-rose-50 text-rose-800' },
}

export function fechaCita(valor: string | null | undefined): string {
  if (!valor) return '—'
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) return valor
  return fecha.toLocaleString('es', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}
