export const EJEMPLO_CLIENTE = {
  nombre: 'María',
  nombre_completo: 'María López',
  apellido: 'López',
  telefono: '51999888777',
  distrito: 'Miraflores',
  fecha: new Date().toLocaleDateString('es', { day: '2-digit', month: '2-digit', year: 'numeric' }),
  hora: new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }),
  fecha_cita: new Date(Date.now() + 86400000).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }),
  hora_cita: '10:30',
  titulo_cita: 'Consulta',
} as const

export const VARIABLES_MENSAJE = [
  { token: '{{nombre}}', etiqueta: 'Nombre', ejemplo: EJEMPLO_CLIENTE.nombre },
  { token: '{{nombre_completo}}', etiqueta: 'Nombre completo', ejemplo: EJEMPLO_CLIENTE.nombre_completo },
  { token: '{{apellido}}', etiqueta: 'Apellido', ejemplo: EJEMPLO_CLIENTE.apellido },
  { token: '{{telefono}}', etiqueta: 'Teléfono', ejemplo: EJEMPLO_CLIENTE.telefono },
  { token: '{{distrito}}', etiqueta: 'Distrito', ejemplo: EJEMPLO_CLIENTE.distrito },
  { token: '{{fecha}}', etiqueta: 'Fecha', ejemplo: EJEMPLO_CLIENTE.fecha },
  { token: '{{hora}}', etiqueta: 'Hora', ejemplo: EJEMPLO_CLIENTE.hora },
  { token: '{{fecha_cita}}', etiqueta: 'Fecha cita', ejemplo: EJEMPLO_CLIENTE.fecha_cita },
  { token: '{{hora_cita}}', etiqueta: 'Hora cita', ejemplo: EJEMPLO_CLIENTE.hora_cita },
  { token: '{{titulo_cita}}', etiqueta: 'Título cita', ejemplo: EJEMPLO_CLIENTE.titulo_cita },
] as const

export function personalizarVista(texto: string): string {
  return VARIABLES_MENSAJE.reduce(
    (acc, v) => acc.replace(new RegExp(v.token.replace(/[{}]/g, '\\$&'), 'gi'), v.ejemplo),
    texto,
  )
}

export function rellenarNumeros(texto: string, valores: string[], desde = 0): string {
  return texto.replace(/\{\{\s*(\d+)\s*\}\}/g, (_, n: string) => valores[desde + Number(n) - 1]?.trim() || `{{${n}}}`)
}

export function valorDatetimeLocal(fecha: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}T${pad(fecha.getHours())}:${pad(fecha.getMinutes())}`
}

export function enUnaHora(): string {
  const fecha = new Date()
  fecha.setMinutes(fecha.getMinutes() + 60, 0, 0)
  return valorDatetimeLocal(fecha)
}
