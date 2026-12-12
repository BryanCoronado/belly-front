export type UsuarioSesion = {
  id: number
  id_empresa: number
  empresa: string
  empresa_nombre?: string | null
  usuario: string
  nombres: string | null
  apellidos: string | null
  foto?: string | null
  sudo?: number
  operador?: boolean
  impersonando?: boolean
  modo_ahorro?: boolean
  cuenta?: EstadoCuenta
}

export type EstadoSuscripcion = 'prueba' | 'activa' | 'por_pagar' | 'suspendida' | 'cancelada'

export type EstadoCuenta = {
  estado: EstadoSuscripcion
  prueba_hasta: string | null
  /** Días hasta que termina la prueba, el periodo pagado o el plazo para pagar, según el estado. */
  dias_restantes: number
  periodo_inicio?: string | null
  periodo_fin?: string | null
  gracia_hasta?: string | null
  renovar?: boolean
  suspendida_at?: string | null
  cancelada_at?: string | null
  motivo?: string | null
  pago: {
    id?: number
    monto: number
    moneda: string
    monto_local?: number
    moneda_local?: string
    periodo: string
    periodo_inicio?: string | null
    periodo_fin?: string | null
    vencimiento: string | null
  } | null
  proximo_cobro?: {
    fecha: string
    monto: number
    moneda: string
    monto_local?: number
    moneda_local?: string
  } | null
}

/** Suspendida o cancelada: el admin solo entra a Membresía y los asesores no entran. */
export function cuentaBloqueada(cuenta?: EstadoCuenta | null): boolean {
  return cuenta?.estado === 'suspendida' || cuenta?.estado === 'cancelada'
}

export type Sesion = {
  token: string
  usuario: UsuarioSesion
}

const CLAVE = 'belly.sesion'
const CLAVE_VENCIDA = 'belly.sesion.vencida'
const CLAVE_MOTIVO = 'belly.sesion.motivo'
let expulsando = false

function crudoSesion(): string | null {
  return sessionStorage.getItem(CLAVE) ?? localStorage.getItem(CLAVE)
}

export function leerSesion(): Sesion | null {
  const crudo = crudoSesion()
  if (!crudo) {
    return null
  }

  try {
    const sesion = JSON.parse(crudo) as Sesion
    if (!sesion.token || !sesion.usuario?.usuario) {
      return null
    }
    if (tokenVencido(sesion.token)) {
      marcarSesionVencida()
      if (sessionStorage.getItem(CLAVE)) {
        sessionStorage.removeItem(CLAVE)
      } else {
        localStorage.removeItem(CLAVE)
      }
      return null
    }
    return sesion
  } catch {
    return null
  }
}

export function guardarSesion(sesion: Sesion) {
  sessionStorage.removeItem(CLAVE_VENCIDA)
  const texto = JSON.stringify(sesion)
  if (sesion.usuario.impersonando) {
    sessionStorage.setItem(CLAVE, texto)
  } else {
    sessionStorage.removeItem(CLAVE)
    localStorage.setItem(CLAVE, texto)
  }
  window.dispatchEvent(new Event('belly-sesion'))
}

export function actualizarUsuarioSesion(parcial: Partial<UsuarioSesion>) {
  const sesion = leerSesion()
  if (!sesion) return
  guardarSesion({ ...sesion, usuario: { ...sesion.usuario, ...parcial } })
}

export function sincronizarCuenta(cuenta?: EstadoCuenta | null) {
  if (!cuenta) return
  const actual = leerSesion()?.usuario.cuenta
  if (JSON.stringify(actual) === JSON.stringify(cuenta)) return
  actualizarUsuarioSesion({ cuenta })
}

/** El API respondió 402: la cuenta quedó suspendida o cancelada y solo puede usar Membresía. */
export function marcarCuentaSuspendida(estado: 'suspendida' | 'cancelada' = 'suspendida') {
  const actual = leerSesion()?.usuario.cuenta
  if (actual?.estado === estado) return
  actualizarUsuarioSesion({
    cuenta: { ...(actual ?? { prueba_hasta: null, pago: null }), estado, dias_restantes: 0 },
  })
}

export function cerrarSesion() {
  if (sessionStorage.getItem(CLAVE)) {
    sessionStorage.removeItem(CLAVE)
    return
  }
  localStorage.removeItem(CLAVE)
}

export function salirImpersonacion() {
  sessionStorage.removeItem(CLAVE)
  window.location.replace('/operador/empresas')
}

/** El API rechazó el token (vencido o inválido): borra la sesión y manda al login. */
export function expulsarPorTokenVencido() {
  echarDeLaSesion('vencida')
}

export function expulsarPorEmpresaPausada() {
  echarDeLaSesion('pausada')
}

/** Un asesor cuya empresa dejó de pagar: sale y no puede volver a entrar hasta que paguen. */
export function expulsarPorCuentaSuspendida() {
  echarDeLaSesion('suspendida')
}

type MotivoCierre = 'vencida' | 'pausada' | 'suspendida'

function echarDeLaSesion(motivo: MotivoCierre) {
  const ruta = window.location.pathname
  if (expulsando || ruta === '/' || ruta === '/registro' || ruta === '/acceso' || ruta.startsWith('/c/')) {
    return
  }
  expulsando = true
  sessionStorage.setItem(CLAVE_MOTIVO, motivo)
  marcarSesionVencida()
  const impersonando = Boolean(sessionStorage.getItem(CLAVE))
  cerrarSesion()
  window.location.replace(impersonando ? '/operador/empresas' : ruta.startsWith('/operador') ? '/acceso' : '/')
}

export function consumirSesionVencida(): boolean {
  return consumirMotivoCierre() === 'vencida'
}

export function consumirMotivoCierre(): MotivoCierre | null {
  const motivo = sessionStorage.getItem(CLAVE_MOTIVO)
  sessionStorage.removeItem(CLAVE_MOTIVO)
  const vencida = sessionStorage.getItem(CLAVE_VENCIDA) === '1'
  if (vencida) {
    sessionStorage.removeItem(CLAVE_VENCIDA)
  }
  if (motivo === 'pausada' || motivo === 'suspendida') {
    return motivo
  }
  return vencida ? 'vencida' : null
}

function marcarSesionVencida() {
  sessionStorage.setItem(CLAVE_VENCIDA, '1')
}

/** Lee el `exp` del JWT sin validar la firma: eso lo hace el API. */
function tokenVencido(token: string): boolean {
  const parte = token.split('.')[1]
  if (!parte) {
    return true
  }
  try {
    const base64 = parte.replace(/-/g, '+').replace(/_/g, '/')
    const relleno = '='.repeat((4 - (base64.length % 4)) % 4)
    const payload = JSON.parse(atob(base64 + relleno)) as { exp?: number }
    const expira = Number(payload.exp)
    return Number.isFinite(expira) && expira * 1000 <= Date.now()
  } catch {
    return false
  }
}

export function nombreVisible(usuario: UsuarioSesion): string {
  const nombre = [usuario.nombres, usuario.apellidos].filter(Boolean).join(' ').trim()
  return arreglarNombre(nombre || usuario.usuario)
}

function arreglarNombre(texto: string): string {
  return texto
    .replace(/Due\uFFFDo/g, 'Dueño')
    .replace(/Due�o/g, 'Dueño')
    .replace(/Due├▒o/g, 'Dueño')
    .replace(/DueÃ±o/g, 'Dueño')
}

export function esAdministrador(usuario?: UsuarioSesion | null): boolean {
  return Number(usuario?.sudo) === 1
}

/** Dueño de Belly: cuenta aparte, no una empresa del CRM. */
export function esOperador(usuario?: UsuarioSesion | null): boolean {
  return usuario?.operador === true
}

export function rutaTrasEntrar(usuario?: UsuarioSesion | null): string {
  // Tras login: modo WhatsApp (chat inmersivo). El dashboard queda en /inicio.
  return esOperador(usuario) ? '/operador' : '/chats'
}
