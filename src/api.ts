import { urlMedia } from '@/lib/media'
import {
  expulsarPorCuentaSuspendida,
  expulsarPorEmpresaPausada,
  expulsarPorTokenVencido,
  leerSesion,
  marcarCuentaSuspendida,
  type EstadoCuenta,
  type Sesion,
} from '@/sesion'

const BASE = import.meta.env.VITE_API_URL || '/api'

function conMediaProducto<T extends { imagen_url?: string | null; imagenes?: string[] }>(item: T): T {
  return {
    ...item,
    imagen_url: item.imagen_url ? urlMedia(item.imagen_url) : item.imagen_url,
    imagenes: Array.isArray(item.imagenes) ? item.imagenes.map((url) => urlMedia(url)) : item.imagenes,
  }
}

function conMediaFamilia<T extends { imagen_url?: string | null }>(item: T): T {
  return { ...item, imagen_url: item.imagen_url ? urlMedia(item.imagen_url) : item.imagen_url }
}

export type Fila = Record<string, unknown>

export type Lista = {
  filas: Fila[]
  total: number
}

export type PermisoRol = {
  id: number
  id_padre?: number | null
  nombre: string
  descripcion: string
  grupo?: string
  alias?: string
  tipo?: 'modulo' | 'accion'
  requiere_whatsapp?: boolean
  solo_admin?: boolean
  acc_lectura: number
  acc_crear: number
  acc_actualizar: number
  acc_eliminar: number
}

export type Rol = {
  id: number
  rol: string
  descripcion: string
  es_admin: number
  permisos?: PermisoRol[]
}

export type DatosUsuario = {
  usuario: string
  password?: string
  nombres: string
  apellidos: string
  correo: string
  celular: string
  nro_documento: string
  id_rol: number
  id_grupo_usuario?: number
}

export type MiembroGrupo = {
  id: number
  nombre: string
}

export type GrupoUsuario = {
  id: number
  grupo: string
  descripcion: string
  es_base?: number
  miembros?: MiembroGrupo[]
}

export type DetalleGrupo = Omit<GrupoUsuario, 'miembros'> & {
  miembros: number[]
}

export type DatosGrupo = {
  grupo: string
  descripcion: string
  miembros: number[]
}

export type DatosRegistro = {
  empresa: string
  nombre: string
  nombres: string
  apellidos: string
  correo: string
  username: string
  password: string
  codigo_pais: string
  celular: string
  documento: string
  web: string
  /** peru = pide DNI/RUC · internacional = sin documento fiscal peruano */
  modo?: 'peru' | 'internacional'
  plan?: string
}

export type DocumentoConsulta = {
  tipo: 'dni' | 'ruc' | string
  numero: string
  nombre: string
  nombres: string
  apellidos: string
  estado: string
  condicion: string
  direccion: string
  representante_nombre: string
  representante_cargo: string
}

export type ErrorMeta = {
  codigo: string
  titulo: string
  motivo: string
  solucion: string
  aviso: string
  conocido?: boolean
}

export class ErrorSolicitud extends Error {
  meta?: ErrorMeta
  constructor(mensaje: string, meta?: ErrorMeta) {
    super(mensaje)
    this.name = 'ErrorSolicitud'
    this.meta = meta
  }
}

type Respuesta = {
  success?: boolean
  token?: string
  usuario?: Sesion['usuario']
  data?: unknown
  mensajes?: unknown
  hay_anteriores?: boolean
  pagination?: { total?: number }
  messages?: string | { error?: string }
  message?: string
  error?: string
  aviso?: string | null
  error_meta?: ErrorMeta
}

export async function entrar(identificador: string, password: string): Promise<Sesion> {
  const cuerpo = identificador.includes('@')
    ? { correo: identificador, password }
    : { username: identificador, password }
  const datos = await solicitar('/v1/auth/login', { method: 'POST', cuerpo })
  if (!datos.token || !datos.usuario) {
    throw new Error('No se pudo iniciar sesión.')
  }
  return { token: datos.token, usuario: datos.usuario }
}

export async function registrar(datos: DatosRegistro): Promise<void> {
  await solicitar('/v1/auth/registro', { method: 'POST', cuerpo: datos })
}

export async function listarPlanesRegistro(codigoPais?: string): Promise<PlanBelly[]> {
  const consulta = codigoPais ? `?codigo_pais=${encodeURIComponent(codigoPais)}` : ''
  const datos = await solicitar(`/v1/auth/planes${consulta}`, { method: 'GET' })
  return Array.isArray(datos.data) ? (datos.data as PlanBelly[]) : []
}

export async function consultarDocumento(documento: string): Promise<DocumentoConsulta> {
  const datos = await solicitar('/v1/auth/consultar-documento', {
    method: 'POST',
    cuerpo: { documento },
  })
  return datos.data as DocumentoConsulta
}

export type DestinoAviso = {
  id: number
  nombre: string
  foto: string | null
  admin: boolean
}

export type PerfilCuenta = {
  nombres: string
  apellidos: string
  correo: string
  celular: string
  foto: string | null
  usuario: string
  empresa: { nombre: string; correo: string; id_aviso_ia: number | null; modo_ahorro?: boolean }
  operador?: boolean
  cuenta?: EstadoCuenta
  destinos_aviso?: DestinoAviso[]
}

export async function leerPerfil(): Promise<PerfilCuenta> {
  const datos = await solicitar('/v1/perfil', { method: 'GET', conToken: true })
  return datos.data as PerfilCuenta
}

export async function guardarPerfil(cuerpo: {
  nombres: string
  apellidos: string
  correo: string
  celular: string
  password_actual?: string
  password_nueva?: string
}): Promise<PerfilCuenta> {
  const datos = await solicitar('/v1/perfil', { method: 'PUT', cuerpo, conToken: true })
  return datos.data as PerfilCuenta
}

export async function subirFotoPerfil(archivo: File): Promise<PerfilCuenta> {
  const formulario = new FormData()
  formulario.append('foto', archivo)
  const datos = await solicitar('/v1/perfil/foto', { method: 'POST', formulario, conToken: true })
  return datos.data as PerfilCuenta
}

export async function guardarEmpresaPerfil(cuerpo: {
  nombre: string
  correo: string
  id_aviso_ia?: number | null
  modo_ahorro?: boolean
}): Promise<PerfilCuenta> {
  const datos = await solicitar('/v1/perfil/empresa', { method: 'PUT', cuerpo, conToken: true })
  return datos.data as PerfilCuenta
}

export type ModuloMenu = {
  id: number
  nombre: string
  url: string
  icon: string
  descripcion: string
  alias: string
  hijos: ModuloMenu[]
}

export type GrupoMenu = {
  id: number
  grupo: string
  modulos: ModuloMenu[]
}

export async function crearUsuario(datos: DatosUsuario): Promise<void> {
  await solicitar('/v1/usuario/crear', { method: 'POST', cuerpo: datos, conToken: true })
}

export async function editarUsuario(id: number, datos: DatosUsuario): Promise<void> {
  await solicitar(`/v1/usuario/editar/${id}`, { method: 'PUT', cuerpo: datos, conToken: true })
}

export type MiPermiso = {
  alias: string
  acc_lectura: number | boolean
  acc_crear: number | boolean
  acc_actualizar: number | boolean
  acc_eliminar: number | boolean
}

export async function leerMisPermisos(): Promise<MiPermiso[]> {
  const datos = await solicitar('/v1/auth/permisos', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as MiPermiso[]) : []
}

export async function leerMenu(): Promise<GrupoMenu[]> {
  const datos = await solicitar('/v1/acceso/menu', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as GrupoMenu[]) : []
}

export async function leerRoles(): Promise<Rol[]> {
  const datos = await solicitar('/v1/acceso/roles', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as Rol[]) : []
}

export async function leerRol(id: number): Promise<Rol> {
  const datos = await solicitar(`/v1/acceso/roles/${id}`, { method: 'GET', conToken: true })
  return datos.data as Rol
}

export async function guardarRol(datos: { rol: string; descripcion: string; permisos: PermisoRol[] }, id?: number): Promise<Rol> {
  const respuesta = await solicitar(id ? `/v1/acceso/roles/${id}` : '/v1/acceso/roles', {
    method: id ? 'PUT' : 'POST',
    cuerpo: datos,
    conToken: true,
  })
  return respuesta.data as Rol
}

export async function eliminarRol(id: number): Promise<void> {
  await solicitar(`/v1/acceso/roles/${id}`, { method: 'DELETE', conToken: true })
}

export async function leerGrupos(): Promise<GrupoUsuario[]> {
  const datos = await solicitar('/v1/acceso/grupos', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as GrupoUsuario[]) : []
}

export async function leerGrupo(id: number): Promise<DetalleGrupo> {
  const datos = await solicitar(`/v1/acceso/grupos/${id}`, { method: 'GET', conToken: true })
  return datos.data as DetalleGrupo
}

export async function guardarGrupo(datos: DatosGrupo, id?: number): Promise<GrupoUsuario> {
  const respuesta = await solicitar(id ? `/v1/acceso/grupos/${id}` : '/v1/acceso/grupos', {
    method: id ? 'PUT' : 'POST',
    cuerpo: datos,
    conToken: true,
  })
  return respuesta.data as GrupoUsuario
}

export async function eliminarGrupo(id: number): Promise<void> {
  await solicitar(`/v1/acceso/grupos/${id}`, { method: 'DELETE', conToken: true })
}

export async function leerCatalogo(): Promise<PermisoRol[]> {
  const datos = await solicitar('/v1/acceso/permisos', { method: 'GET', conToken: true })
  const filas = Array.isArray(datos.data) ? (datos.data as PermisoRol[]) : []
  return filas.map((modulo) => ({
    ...modulo,
    acc_lectura: 0,
    acc_crear: 0,
    acc_actualizar: 0,
    acc_eliminar: 0,
  }))
}

export async function cambiarEstadoUsuario(id: number, estado: 0 | 1): Promise<void> {
  await solicitar(`/v1/usuario/estado/${id}`, { method: 'PUT', cuerpo: { estado }, conToken: true })
}

export async function leerLista(ruta: string): Promise<Lista> {
  const datos = await solicitar(ruta, { method: 'GET', conToken: true })
  const filas = Array.isArray(datos.data) ? (datos.data as Fila[]) : []
  return { filas, total: datos.pagination?.total ?? filas.length }
}

export function texto(fila: Fila, ...claves: string[]): string {
  for (const clave of claves) {
    const valor = fila[clave]
    if (typeof valor === 'string' && valor.trim() !== '') {
      return valor.trim()
    }
    if (typeof valor === 'number') {
      return String(valor)
    }
  }
  return ''
}

export type BandejaChat = 'activos' | 'no_leidos' | 'pendientes' | 'archivados' | 'finalizados'

export type ConversacionChat = {
  id: number
  id_app: number
  id_estado: number
  /** 1 = oculto de la bandeja principal, sin cerrar la conversación */
  archivado?: number | string | null
  id_usuario?: number | null
  usuario_es_bot?: number | string | null
  id_cliente: number | null
  telefono: string | null
  nombre_cliente: string | null
  apellido_cliente: string | null
  nombre_completo_cliente: string | null
  nombre_app: string | null
  telefono_app?: string | null
  etiqueta_nombre: string | null
  etiqueta_color: string | null
  etapa_nombre: string | null
  etapa_color: string | null
  tipo_nombre: string | null
  tipo_color: string | null
  mensajes_no_leidos: number
  texto_ultimo_mensaje: string | null
  ultimo_mensaje_fecha: string | null
  updated_at?: string | null
  ultimo_mensaje_contesta: 'cliente' | 'usuario' | 'bot' | null
  /** 1 inicial · 2 enviado · 3 entregado · 4 leído · 5 error */
  ultimo_mensaje_id_estado?: number | null
  /** Sesión activa del asistente IA en este chat */
  ia_activa?: boolean | number | null
  ia_id_agente?: number | null
  ia_agente_nombre?: string | null
  ia_agente_color?: string | null
  etiquetas?: { id: number; nombre: string; color: string }[]
}

export type MetaIaChat = {
  ia_activa: boolean
  id_agente?: number | null
  agente_nombre?: string | null
}

export type FiltrosChat = {
  id_etapa?: number | null
  id_tipo?: number | null
  id_etiqueta_cliente?: number | null
}

export type InteractivoChat = {
  tipo: 'botones' | 'lista'
  boton?: string
  opciones: { titulo: string; descripcion?: string }[]
}

export type AutorMensaje = {
  id: number
  nombre: string
  foto: string | null
}

export type MensajeChat = {
  id: number
  id_conversacion: number
  id_estado: number
  mensaje: string | null
  contesta: 'cliente' | 'usuario' | 'bot'
  id_usuario?: number | null
  autor?: AutorMensaje | null
  media_type: string | null
  media_url: string | null
  cod_error: string | null
  error_meta?: ErrorMeta | null
  created_at: string
  id_mensaje_whatsapp?: string | null
  mensaje_responde_contenido?: { id?: number; mensaje: string | null; contesta: string; media_type: string | null } | null
  /** Botones o lista que envió el bot (se dibujan igual que en WhatsApp). */
  interactivo?: InteractivoChat
  pendiente?: boolean
  reacciones?: { emoji: string; de: 'cliente' | 'negocio' }[]
}

export type ComponentePlantilla = {
  type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS'
  format?: string
  text?: string
  example?: { header_handle?: string | string[]; header_text?: string[] }
  buttons?: { type: string; text?: string; url?: string }[]
}

export type PlantillaWhatsapp = {
  id: string
  name: string
  language: string
  category?: string
  components?: ComponentePlantilla[]
}

export type RespuestaRapida = {
  id: number
  nombre: string
  contenido: string
  imagen_url?: string | null
}

export type MotivoCierre = {
  id: number
  nombre: string
  color?: string
}

export type ContadoresChat = {
  mensajes_no_leidos: number
  falta_responder: number
  badge_chat: number
}

const RUTAS_BANDEJA: Record<BandejaChat, string> = {
  activos: '/v1/conversacion/listar',
  no_leidos: '/v1/conversacion/no-leidos',
  pendientes: '/v1/conversacion/falta-responder',
  archivados: '/v1/conversacion/archivadas',
  finalizados: '/v1/conversacion/finalizadas',
}

/** Chats que el asistente IA está atendiendo ahora (solo administrador). */
export async function leerChatsIa(busqueda: string, filtros: FiltrosChat = {}): Promise<ConversacionChat[]> {
  const parametros = new URLSearchParams({ page: '1' })
  if (busqueda.trim() !== '') {
    parametros.set('search', busqueda.trim())
  }
  if (filtros.id_etapa) parametros.set('id_etapa', String(filtros.id_etapa))
  if (filtros.id_tipo !== undefined && filtros.id_tipo !== null) parametros.set('id_tipo', String(filtros.id_tipo))
  if (filtros.id_etiqueta_cliente) parametros.set('id_etiqueta_cliente', String(filtros.id_etiqueta_cliente))
  const datos = await solicitar(`/v1/conversacion/bandeja-ia?${parametros}`, { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as ConversacionChat[]).map(normalizarChatLista) : []
}

export async function leerChats(bandeja: BandejaChat, busqueda: string, filtros: FiltrosChat = {}): Promise<ConversacionChat[]> {
  const parametros = new URLSearchParams({ page: '1' })
  if (busqueda.trim() !== '') {
    parametros.set('search', busqueda.trim())
  }
  if (filtros.id_etapa) parametros.set('id_etapa', String(filtros.id_etapa))
  if (filtros.id_tipo !== undefined && filtros.id_tipo !== null) parametros.set('id_tipo', String(filtros.id_tipo))
  if (filtros.id_etiqueta_cliente) parametros.set('id_etiqueta_cliente', String(filtros.id_etiqueta_cliente))
  const datos = await solicitar(`${RUTAS_BANDEJA[bandeja]}?${parametros}`, { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as ConversacionChat[]).map(normalizarChatLista) : []
}

type DetalleConversacion = {
  conversacion: { id: number; id_app: number; id_estado: number; id_usuario?: number | null }
  usuario?: { id: number | null; es_bot?: number }
  cliente: { id: number | null; nombre: string | null; apellido: string | null; nombre_completo: string | null; telefono: string | null }
  app: { nombre: string | null }
  detalle: { etiqueta: { nombre: string | null; color: string | null } }
  ia?: { ia_activa?: boolean | number; id_agente?: number | null; agente_nombre?: string | null; agente_color?: string | null }
}

function normalizarChatLista<T extends ConversacionChat>(fila: T): T {
  return {
    ...fila,
    ia_activa: Number(fila.ia_activa) === 1,
    ia_agente_nombre: fila.ia_agente_nombre ?? null,
    ia_agente_color: fila.ia_agente_color ?? null,
    etiquetas: Array.isArray(fila.etiquetas) ? fila.etiquetas : [],
  }
}

export async function eliminarChat(id: number): Promise<{ cliente_eliminado: boolean }> {
  const datos = await solicitar(`/v1/conversacion/${id}`, { method: 'DELETE', conToken: true })
  const cuerpo = datos.data as { cliente_eliminado?: boolean } | undefined
  return { cliente_eliminado: Boolean(cuerpo?.cliente_eliminado) }
}

export async function leerDestinoAviso(id: number): Promise<{
  id_usuario: number | null
  es_bot: boolean
  nombre: string | null
}> {
  const datos = await solicitar(`/v1/conversacion/ver/${id}`, { method: 'GET', conToken: true })
  const cuerpo = datos.data as DetalleConversacion
  return {
    id_usuario: cuerpo.usuario?.id ?? cuerpo.conversacion.id_usuario ?? null,
    es_bot: Number(cuerpo.usuario?.es_bot) === 1,
    nombre: cuerpo.cliente.nombre_completo || cuerpo.cliente.nombre || null,
  }
}

export async function leerConversacion(id: number): Promise<ConversacionChat> {
  const datos = await solicitar(`/v1/conversacion/ver/${id}`, { method: 'GET', conToken: true })
  const { conversacion, cliente, app, detalle, usuario, ia } = datos.data as DetalleConversacion
  return normalizarChatLista({
    id: Number(conversacion.id),
    id_app: Number(conversacion.id_app),
    id_estado: Number(conversacion.id_estado),
    id_usuario: usuario?.id ?? conversacion.id_usuario ?? null,
    usuario_es_bot: usuario?.es_bot ?? null,
    id_cliente: cliente.id ? Number(cliente.id) : null,
    telefono: cliente.telefono,
    nombre_cliente: cliente.nombre,
    apellido_cliente: cliente.apellido,
    nombre_completo_cliente: cliente.nombre_completo,
    nombre_app: app.nombre,
    etiqueta_nombre: detalle.etiqueta.nombre,
    etiqueta_color: detalle.etiqueta.color,
    etapa_nombre: null,
    etapa_color: null,
    tipo_nombre: null,
    tipo_color: null,
    mensajes_no_leidos: 0,
    texto_ultimo_mensaje: null,
    ultimo_mensaje_fecha: null,
    ultimo_mensaje_contesta: null,
    ia_activa: ia?.ia_activa ?? false,
    ia_id_agente: ia?.id_agente ?? null,
    ia_agente_nombre: ia?.agente_nombre ?? null,
    ia_agente_color: ia?.agente_color ?? null,
  })
}

export async function delegarChatIa(idConversacion: number, idAgente?: number | null): Promise<MetaIaChat> {
  const datos = await solicitar(`/v1/ia/conversaciones/${idConversacion}/delegar`, {
    method: 'POST',
    cuerpo: idAgente ? { id_agente: idAgente } : {},
    conToken: true,
  })
  const meta = datos.data as MetaIaChat & { ia_activa?: boolean | number }
  return { ...meta, ia_activa: Boolean(meta.ia_activa) }
}

export async function retirarChatIa(idConversacion: number): Promise<MetaIaChat> {
  const datos = await solicitar(`/v1/ia/conversaciones/${idConversacion}/retirar`, { method: 'POST', cuerpo: {}, conToken: true })
  const meta = datos.data as MetaIaChat & { ia_activa?: boolean | number }
  return { ...meta, ia_activa: Boolean(meta.ia_activa) }
}

export async function leerContadoresChat(): Promise<ContadoresChat> {
  const datos = await solicitar('/v1/conversacion/contadores-sidebar', { method: 'GET', conToken: true })
  return datos.data as ContadoresChat
}

export type StickerTienda = {
  id: string
  titulo: string
  preview: string
  url: string
}

export async function leerStickers(busqueda = ''): Promise<{ lista: StickerTienda[]; aviso: string | null }> {
  const parametros = new URLSearchParams()
  if (busqueda.trim() !== '') {
    parametros.set('q', busqueda.trim())
  }
  const datos = await solicitar(`/v1/mensaje/stickers?${parametros}`, { method: 'GET', conToken: true })
  return {
    lista: Array.isArray(datos.data) ? (datos.data as StickerTienda[]) : [],
    aviso: typeof datos.aviso === 'string' ? datos.aviso : null,
  }
}

export async function reaccionarMensaje(
  idConversacion: number,
  wamid: string,
  emoji: string,
): Promise<{ emoji: string; de: 'cliente' | 'negocio' }[]> {
  const datos = await solicitar('/v1/mensaje/reaccionar', {
    method: 'POST',
    cuerpo: { id_conversacion: idConversacion, id_mensaje_whatsapp: wamid, emoji },
    conToken: true,
  })
  const lista = (datos.data as { reacciones?: { emoji: string; de: 'cliente' | 'negocio' }[] } | undefined)?.reacciones
  return Array.isArray(lista) ? lista : []
}

export async function avisarEscribiendo(idConversacion: number): Promise<void> {
  await solicitar('/v1/mensaje/escribiendo', {
    method: 'POST',
    cuerpo: { id_conversacion: idConversacion },
    conToken: true,
  })
}

export async function leerMensajes(
  idConversacion: number,
  corte?: { antes?: number; desde?: number },
): Promise<{ mensajes: MensajeChat[]; hayAnteriores: boolean }> {
  const parametros = new URLSearchParams()
  if (corte?.antes) parametros.set('antes', String(corte.antes))
  if (corte?.desde) parametros.set('desde', String(corte.desde))
  const cola = parametros.toString()
  const datos = await solicitar(`/v1/mensaje/listar-conversacion/${idConversacion}${cola ? `?${cola}` : ''}`, {
    method: 'GET',
    conToken: true,
  })
  return {
    mensajes: Array.isArray(datos.mensajes) ? (datos.mensajes as MensajeChat[]) : [],
    hayAnteriores: Boolean(datos.hay_anteriores),
  }
}

export type MensajeEnviado = {
  id: number
  id_estado?: number
  mensaje?: string | null
  contesta?: MensajeChat['contesta']
  media_type?: string | null
  media_url?: string | null
  id_mensaje_whatsapp?: string | null
  cod_error?: string | null
  created_at?: string
}

function mensajeEnviado(datos: Respuesta): MensajeEnviado | null {
  const fila = datos.data
  if (!fila || typeof fila !== 'object') return null
  const origen = fila as Record<string, unknown>
  const id = Number(origen.id)
  if (!id) return null
  const contesta = origen.contesta === 'bot' || origen.contesta === 'cliente' ? origen.contesta : 'usuario'
  return {
    id,
    id_estado: Number(origen.id_estado) || 2,
    mensaje: typeof origen.mensaje === 'string' ? origen.mensaje : null,
    contesta,
    media_type: typeof origen.media_type === 'string' ? origen.media_type : null,
    media_url: typeof origen.media_url === 'string' ? origen.media_url : null,
    id_mensaje_whatsapp: typeof origen.id_mensaje_whatsapp === 'string' ? origen.id_mensaje_whatsapp : null,
    cod_error: typeof origen.cod_error === 'string' ? origen.cod_error : null,
    created_at: typeof origen.created_at === 'string' ? origen.created_at : undefined,
  }
}

export async function abrirChat(idConversacion: number): Promise<void> {
  await solicitar(`/v1/conversacion/abrir/${idConversacion}`, { method: 'PUT', conToken: true })
}

export type ExtraMensaje = {
  idMensajeResponde?: string
  tipo?: 'sticker' | 'location' | 'audio'
  latitude?: number
  longitude?: number
  name?: string
  address?: string
  mediaUrl?: string
}

export async function enviarMensaje(
  idConversacion: number,
  mensaje: string,
  archivo?: File,
  extra?: ExtraMensaje | string,
): Promise<MensajeEnviado | null> {
  const datos: ExtraMensaje = typeof extra === 'string' ? { idMensajeResponde: extra } : extra ?? {}

  if (datos.tipo === 'location' && datos.latitude != null && datos.longitude != null) {
    return mensajeEnviado(
      await solicitar('/v1/mensaje/enviar', {
        method: 'POST',
        cuerpo: {
          id_conversacion: idConversacion,
          media_type: 'location',
          latitude: String(datos.latitude),
          longitude: String(datos.longitude),
          name: datos.name ?? 'Ubicación',
          address: datos.address ?? '',
          ...(datos.idMensajeResponde ? { id_mensaje_responde: datos.idMensajeResponde } : {}),
        },
        conToken: true,
      }),
    )
  }

  if (datos.mediaUrl) {
    return mensajeEnviado(
      await solicitar('/v1/mensaje/enviar', {
        method: 'POST',
        cuerpo: {
          id_conversacion: idConversacion,
          mensaje,
          media_type: 'image',
          media_url: datos.mediaUrl,
          ...(datos.idMensajeResponde ? { id_mensaje_responde: datos.idMensajeResponde } : {}),
        },
        conToken: true,
      }),
    )
  }

  if (!archivo) {
    return mensajeEnviado(
      await solicitar('/v1/mensaje/enviar', {
        method: 'POST',
        cuerpo: {
          id_conversacion: idConversacion,
          mensaje,
          ...(datos.idMensajeResponde ? { id_mensaje_responde: datos.idMensajeResponde } : {}),
        },
        conToken: true,
      }),
    )
  }
  const formulario = new FormData()
  formulario.append('id_conversacion', String(idConversacion))
  formulario.append('file', archivo)
  if (mensaje.trim() !== '') {
    formulario.append('mensaje', mensaje.trim())
  }
  if (datos.idMensajeResponde) {
    formulario.append('id_mensaje_responde', datos.idMensajeResponde)
  }
  if (datos.tipo) {
    formulario.append('media_type', datos.tipo)
  } else if (archivo.type.startsWith('audio/') || archivo.name.toLowerCase().includes('nota-de-voz')) {
    formulario.append('media_type', 'audio')
  } else if (archivo.type.startsWith('video/')) {
    formulario.append('media_type', 'video')
  }
  return mensajeEnviado(await solicitar('/v1/mensaje/enviar', { method: 'POST', formulario, conToken: true }))
}

export async function leerPlantillasWhatsapp(idApp: number): Promise<PlantillaWhatsapp[]> {
  const datos = await solicitar(`/v1/plantilla/listar-activas?id_app=${idApp}`, { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as PlantillaWhatsapp[]) : []
}

export async function enviarPlantilla(idConversacion: number, plantilla: PlantillaWhatsapp, variables: string[]): Promise<void> {
  await solicitar('/v1/mensaje/enviar-plantilla', {
    method: 'POST',
    cuerpo: {
      id_conversacion: idConversacion,
      template_id: plantilla.id,
      template_name: plantilla.name,
      language: plantilla.language,
      parameters: variables.map((valor) => ({ type: 'text', text: valor })),
    },
    conToken: true,
  })
}

export async function leerRespuestasRapidas(): Promise<RespuestaRapida[]> {
  const datos = await solicitar('/v1/plantilla-rapida/listar-por-usuario?page=1&perPage=100', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as RespuestaRapida[]) : []
}

export async function guardarRespuestaRapida(
  datos: { nombre: string; contenido: string; imagen?: File; quitarImagen?: boolean },
  id?: number,
): Promise<RespuestaRapida> {
  const formulario = new FormData()
  formulario.append('nombre', datos.nombre)
  formulario.append('contenido', datos.contenido)
  if (datos.imagen) formulario.append('imagen', datos.imagen)
  if (datos.quitarImagen) formulario.append('eliminar_imagen', '1')
  const ruta = id ? `/v1/plantilla-rapida/editar/${id}` : '/v1/plantilla-rapida/crear'
  const respuesta = await solicitar(ruta, { method: 'POST', formulario, conToken: true })
  return respuesta.data as RespuestaRapida
}

export async function eliminarRespuestaRapida(id: number): Promise<void> {
  await solicitar(`/v1/plantilla-rapida/eliminar/${id}`, { method: 'DELETE', conToken: true })
}

export async function leerMotivosCierre(): Promise<MotivoCierre[]> {
  const datos = await solicitar('/v1/motivo-conversacion/listar', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as MotivoCierre[]) : []
}

export async function archivarChat(idConversacion: number, archivado = true): Promise<void> {
  await solicitar(`/v1/conversacion/archivar/${idConversacion}`, {
    method: 'PUT',
    cuerpo: { archivado: archivado ? 1 : 0 },
    conToken: true,
  })
}

export async function finalizarChat(idConversacion: number, idMotivo: number): Promise<void> {
  await solicitar(`/v1/conversacion/finalizar/${idConversacion}`, { method: 'PUT', cuerpo: { id_motivo: idMotivo }, conToken: true })
}

export type EstadoSupervision = 'activos' | 'sin_responder' | 'finalizados'

export type ConversacionSupervision = ConversacionChat & {
  id_usuario: number | null
  asesor_nombre: string | null
  asesor_usuario: string | null
  asesor_foto: string | null
  usuario_es_bot: number | string | null
}

export type FiltrosSupervision = { estado: EstadoSupervision; idUsuario: number | null; busqueda: string }

export async function leerSupervision({ estado, idUsuario, busqueda }: FiltrosSupervision): Promise<ConversacionSupervision[]> {
  const parametros = new URLSearchParams({ page: '1', estado })
  if (idUsuario) {
    parametros.set('id_usuario', String(idUsuario))
  }
  if (busqueda.trim() !== '') {
    parametros.set('search', busqueda.trim())
  }
  const datos = await solicitar(`/v1/conversacion/supervision?${parametros}`, { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as ConversacionSupervision[]).map(normalizarChatLista) : []
}

export async function transferirChat(idConversacion: number, idUsuarioDestino: number): Promise<void> {
  await solicitar(`/v1/conversacion/transferir/${idConversacion}`, {
    method: 'PUT',
    cuerpo: { id_usuario_destino: idUsuarioDestino },
    conToken: true,
  })
}

export type NumeroWhatsapp = {
  id: number
  nombre: string
  telefono: string
  phone_number_id: string
  whatsapp_business_account_id: string
  tiene_token: boolean
  verificado: boolean
  verificado_at: string | null
}

export type EstadoWhatsapp = {
  conectado: boolean
  pasos: { app_meta: boolean; webhook: boolean; numero: boolean }
  app_meta: { meta_app_id: string | null; tiene_app_secret: boolean }
  webhook: {
    url: string
    verify_token: string
    url_configurada: boolean
    url_https: boolean
    verificado_at: string | null
    ultimo_evento_at: string | null
  }
  numeros: NumeroWhatsapp[]
}

export type DatosNumeroWhatsapp = {
  nombre: string
  phone_number_id: string
  whatsapp_business_account_id: string
  access_token: string
}

const RUTA_WHATSAPP = '/v1/integraciones/whatsapp'

/** Número listo para enviar: sirve para elegir desde cuál sale un envío o recordatorio. */
export type NumeroConectado = { id: number; nombre: string; telefono: string }

export async function leerWhatsappConectado(): Promise<{ conectado: boolean; numeros: NumeroConectado[] }> {
  const datos = await solicitar(`${RUTA_WHATSAPP}/conectado`, { method: 'GET', conToken: true })
  const cuerpo = datos.data as { conectado?: boolean; numeros?: NumeroConectado[] } | undefined
  return { conectado: Boolean(cuerpo?.conectado), numeros: Array.isArray(cuerpo?.numeros) ? cuerpo.numeros : [] }
}

export type CategoriaCostoWhatsapp = {
  categoria: string
  tipo: string
  volumen: number
  costo: number
}

export type DiaCostoWhatsapp = {
  fecha: string
  gratis: number
  cobrados: number
  costo: number
}

export type CostosWhatsapp = {
  numero: string
  nombre: string
  mes: string
  cupo: number
  usados_gratis: number
  restantes: number
  cobrados: number
  costo_usd: number
  categorias: CategoriaCostoWhatsapp[]
  dias: DiaCostoWhatsapp[]
  aviso: string | null
  fuente: 'meta' | 'local' | 'entregas'
  actualizado_at?: string | null
  modo_ahorro?: boolean
}

export type ModoEmpresa = {
  modo_ahorro: boolean
}

export async function leerModoEmpresa(): Promise<ModoEmpresa> {
  const datos = await solicitar('/v1/empresa/modo', { method: 'GET', conToken: true })
  return datos.data as ModoEmpresa
}

export async function guardarModoEmpresa(modo_ahorro: boolean): Promise<ModoEmpresa> {
  const datos = await solicitar('/v1/empresa/modo', { method: 'PUT', cuerpo: { modo_ahorro }, conToken: true })
  return datos.data as ModoEmpresa
}

export type AppAsesorDispositivo = {
  id: number
  plataforma: string
  nombre?: string | null
  visto_en?: string | null
  conectado: boolean
}

export type AppAsesorUsuario = {
  id: number
  usuario: string
  nombres?: string
  apellidos?: string
  nombre: string
  foto?: string | null
  activo: boolean
  app_bloqueada: boolean
  conectado: boolean
  ultimo_visto?: string | null
  dispositivos: AppAsesorDispositivo[]
}

export type AppAsesorEstado = {
  activa: boolean
  version?: string
  apk_disponible?: boolean
  apk_url?: string | null
  share_url?: string | null
  apk_tamano?: number | null
  conectados?: number
  usuarios?: AppAsesorUsuario[]
}

export async function leerAppAsesor(): Promise<AppAsesorEstado> {
  const datos = await solicitar('/v1/empresa/app-asesor', { method: 'GET', conToken: true })
  return datos.data as AppAsesorEstado
}

export async function leerAccesosAppAsesor(): Promise<AppAsesorEstado> {
  const datos = await solicitar('/v1/empresa/app-asesor/accesos', { method: 'GET', conToken: true })
  return datos.data as AppAsesorEstado
}

export async function guardarAppAsesor(activa: boolean): Promise<AppAsesorEstado> {
  const datos = await solicitar('/v1/empresa/app-asesor', { method: 'PUT', cuerpo: { activa }, conToken: true })
  return datos.data as AppAsesorEstado
}

export async function guardarAccesoAppAsesor(idUsuario: number, bloqueada: boolean): Promise<AppAsesorEstado> {
  const datos = await solicitar(`/v1/empresa/app-asesor/usuarios/${idUsuario}/acceso`, {
    method: 'PUT',
    cuerpo: { bloqueada },
    conToken: true,
  })
  return datos.data as AppAsesorEstado
}

export async function subirApkAsesor(archivo: File, version?: string): Promise<AppAsesorEstado> {
  const formulario = new FormData()
  formulario.append('apk', archivo)
  if (version?.trim()) formulario.append('version', version.trim())
  const datos = await solicitar('/v1/empresa/app-asesor/apk', { method: 'POST', formulario, conToken: true })
  return datos.data as AppAsesorEstado
}

export type ModulosPlan = {
  catalogo: boolean
  citas: boolean
  recordatorios: boolean
  lista_negra: boolean
  app: boolean
  reparto: boolean
  supervision: boolean
  envios: boolean
  dashboard: boolean
  ia: boolean
}

export type PlanBelly = {
  id: number
  clave: string
  nombre: string
  descripcion: string
  precio_mensual: number
  moneda: string
  /** Precio ya convertido a la moneda del país de registro. */
  precio_local?: number
  moneda_local?: string
  max_conversaciones: number
  max_equipos: number
  max_personas_equipo: number
  max_personas: number
  max_flujos: number
  max_envios: number
  max_numeros: number
  max_plantillas: number
  max_productos: number
  max_familias: number
  max_respuestas: number
  dias_prueba?: number
  incluye_agente_ia: boolean
  incluye?: string[]
  modulos?: ModulosPlan
  /** Todo incluido, sin topes ni cobro; no se ofrece, lo asigna el dueño. */
  colaborador?: boolean
  activo: boolean
  orden: number
}

export type EmpresaOperador = {
  id: number
  nombre: string
  plan: string
  id_plan: number
  plan_nombre: string
  plan_precio: number
  uso?: { conversaciones: number; equipos: number; personas: number; flujos: number; envios: number; numeros: number }
  limites?: { conversaciones: number; equipos: number; personas: number; flujos: number }
  estado: number
  cuenta?: EstadoCuenta
  modo_ahorro: boolean
  propia: boolean
  creada: string | null
  personas: number
  whatsapp: boolean
  whatsapp_numeros?: string[]
  admin_nombre: string
  admin_correo: string
  admin_celular?: string
  admin_usuario?: string
  slug?: string
  codigo_pais?: string
  correo?: string
  tipo_doc?: string
  numero_doc?: string
  razon_social?: string
  direccion_fiscal?: string
  ubigeo?: string
  representante_nombre?: string
  estado_sunat?: string
  condicion_sunat?: string
}

export async function listarEmpresasOperador(): Promise<EmpresaOperador[]> {
  const datos = await solicitar('/v1/configuracion/empresas', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as EmpresaOperador[]) : []
}

export type PersonaEnWeb = {
  id: number
  id_empresa: number
  nombre: string
  usuario: string
  empresa: string
  rol: string
  ruta: string
  desde: string
  visto_en: string
}

export type PresenciaOperador = {
  disponible: boolean
  usando: PersonaEnWeb[]
  mirando: PersonaEnWeb[]
}

export async function listarPresenciaOperador(): Promise<PresenciaOperador> {
  const datos = await solicitar('/v1/configuracion/presencia', { method: 'GET', conToken: true })
  const cuerpo = datos.data as Partial<PresenciaOperador> | undefined
  return {
    disponible: cuerpo?.disponible !== false,
    usando: Array.isArray(cuerpo?.usando) ? cuerpo.usando : [],
    mirando: Array.isArray(cuerpo?.mirando) ? cuerpo.mirando : [],
  }
}

/** Avisa en qué pantalla está esta sesión. No marca chats ni conversaciones. */
export async function anunciarPresencia(ruta: string): Promise<void> {
  await solicitar('/v1/auth/presencia', { method: 'POST', cuerpo: { ruta }, conToken: true })
}

export async function cambiarEstadoEmpresa(id: number, activa: boolean): Promise<void> {
  await solicitar(`/v1/configuracion/empresas/${id}/estado`, {
    method: 'PUT',
    cuerpo: { activa },
    conToken: true,
  })
}

export type VistaMoneda = { codigo: string; pais: string; moneda: string; monto: number | null }

export async function verPreciosPlan(monto: number, moneda: string): Promise<VistaMoneda[]> {
  const consulta = `?monto=${encodeURIComponent(String(monto))}&moneda=${encodeURIComponent(moneda || 'PEN')}`
  const datos = await solicitar(`/v1/configuracion/planes/vista${consulta}`, { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as VistaMoneda[]) : []
}

export async function listarPlanes(codigoPais?: string): Promise<PlanBelly[]> {
  const consulta = codigoPais ? `?codigo_pais=${encodeURIComponent(codigoPais)}` : ''
  const datos = await solicitar(`/v1/configuracion/planes${consulta}`, { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as PlanBelly[]) : []
}

export async function guardarPlan(cuerpo: Partial<PlanBelly>, id?: number): Promise<PlanBelly> {
  const datos = await solicitar(id ? `/v1/configuracion/planes/${id}` : '/v1/configuracion/planes', {
    method: id ? 'PUT' : 'POST',
    cuerpo,
    conToken: true,
  })
  return datos.data as PlanBelly
}

export async function eliminarPlan(id: number): Promise<void> {
  await solicitar(`/v1/configuracion/planes/${id}`, { method: 'DELETE', conToken: true })
}

export async function cambiarClaveEmpresa(idEmpresa: number, password: string): Promise<void> {
  await solicitar(`/v1/configuracion/empresas/${idEmpresa}/clave`, { method: 'PUT', cuerpo: { password }, conToken: true })
}

export async function entrarComoEmpresa(idEmpresa: number): Promise<Sesion> {
  const datos = await solicitar(`/v1/configuracion/empresas/${idEmpresa}/entrar`, { method: 'POST', conToken: true })
  if (!datos.token || !datos.usuario) {
    throw new Error('No se pudo entrar a esa cuenta.')
  }
  return { token: datos.token, usuario: { ...datos.usuario, impersonando: true } }
}

export function abrirSesionEmpresa(sesion: Sesion) {
  const url = `${window.location.origin}/entrar-como#${encodeURIComponent(JSON.stringify(sesion))}`
  const ventana = window.open(url, '_blank')
  if (!ventana) {
    throw new Error('El navegador bloqueó la ventana. Permite ventanas emergentes y vuelve a intentar.')
  }
}

export async function asignarPlanEmpresa(idEmpresa: number, id_plan: number): Promise<void> {
  await solicitar(`/v1/configuracion/empresas/${idEmpresa}/plan`, {
    method: 'PUT',
    cuerpo: { id_plan },
    conToken: true,
  })
}

export type PagoBelly = {
  id: number
  id_empresa: number
  empresa: string
  id_plan: number | null
  periodo: string
  periodo_inicio?: string | null
  periodo_fin?: string | null
  tipo?: 'alta' | 'renovacion' | 'manual' | null
  origen?: 'manual' | 'sistema' | 'pasarela' | null
  monto: number
  moneda: string
  monto_local?: number
  moneda_local?: string
  estado: 'pendiente' | 'pagado' | 'vencido' | 'anulado'
  metodo: string | null
  referencia: string | null
  nota: string | null
  vencimiento: string | null
  pagado_at: string | null
  creado: string | null
}

export type UsoPlan = {
  conversaciones: number
  equipos: number
  personas: number
  flujos: number
  envios: number
  numeros: number
  plantillas?: number
  productos?: number
  familias?: number
  respuestas?: number
}

export type CupoEmpresa = {
  plan: PlanBelly
  uso: UsoPlan
  /** Desde qué plan que se ofrece viene cada módulo. */
  desde?: Partial<Record<keyof ModulosPlan, string>>
}

export type CampoAdicional =
  | 'max_numeros'
  | 'max_personas'
  | 'max_conversaciones'
  | 'max_flujos'
  | 'max_equipos'
  | 'max_envios'
  | 'max_personas_equipo'
  | 'max_plantillas'
  | 'max_respuestas'
  | 'max_productos'
  | 'max_familias'
  | 'incluye_agente_ia'

export type AdicionalBelly = {
  id: number
  clave: string
  nombre: string
  descripcion: string
  campo: CampoAdicional
  /** Unidades que suma cada paquete (ej. 1000 chats). */
  cantidad: number
  precio_mensual: number
  moneda: string
  precio_local?: number
  moneda_local?: string
  /** 0 = sin tope de paquetes. */
  maximo: number
  activo: boolean
  orden: number
  /** Paquetes que ya tiene la empresa (solo en Membresía). */
  contratado?: number
  /** False si el plan ya lo trae sin tope. */
  aplica?: boolean
}

export type TotalCuenta = {
  monto: number
  moneda: string
  monto_local: number | null
  moneda_local: string | null
}

export type CuentaEmpresa = {
  plan: PlanBelly
  uso?: UsoPlan
  planes?: PlanBelly[]
  adicionales?: AdicionalBelly[]
  total?: TotalCuenta
  pagos: PagoBelly[]
  estado_cuenta?: EstadoCuenta
}

export async function listarAdicionales(codigoPais?: string): Promise<AdicionalBelly[]> {
  const consulta = codigoPais ? `?codigo_pais=${encodeURIComponent(codigoPais)}` : ''
  const datos = await solicitar(`/v1/configuracion/adicionales${consulta}`, { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as AdicionalBelly[]) : []
}

export async function guardarAdicional(cuerpo: Partial<AdicionalBelly>, id?: number): Promise<AdicionalBelly> {
  const datos = await solicitar(id ? `/v1/configuracion/adicionales/${id}` : '/v1/configuracion/adicionales', {
    method: id ? 'PUT' : 'POST',
    cuerpo,
    conToken: true,
  })
  return datos.data as AdicionalBelly
}

export async function eliminarAdicional(id: number): Promise<void> {
  await solicitar(`/v1/configuracion/adicionales/${id}`, { method: 'DELETE', conToken: true })
}

export type TutorialBelly = {
  id: number
  titulo: string
  descripcion: string
  youtube_id: string
  orden: number
  activo: boolean
}

export type TutorialEdicion = { titulo: string; descripcion: string; enlace: string; activo: boolean }

export async function leerTutoriales(): Promise<TutorialBelly[]> {
  const datos = await solicitar('/v1/tutoriales', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as TutorialBelly[]) : []
}

export async function listarTutorialesOperador(): Promise<TutorialBelly[]> {
  const datos = await solicitar('/v1/configuracion/tutoriales', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as TutorialBelly[]) : []
}

export async function guardarTutorial(cuerpo: TutorialEdicion, id?: number): Promise<TutorialBelly> {
  const datos = await solicitar(id ? `/v1/configuracion/tutoriales/${id}` : '/v1/configuracion/tutoriales', {
    method: id ? 'PUT' : 'POST',
    cuerpo,
    conToken: true,
  })
  return datos.data as TutorialBelly
}

export async function eliminarTutorial(id: number): Promise<void> {
  await solicitar(`/v1/configuracion/tutoriales/${id}`, { method: 'DELETE', conToken: true })
}

export async function ordenarTutoriales(ids: number[]): Promise<TutorialBelly[]> {
  const datos = await solicitar('/v1/configuracion/tutoriales/orden', { method: 'PUT', cuerpo: { ids }, conToken: true })
  return Array.isArray(datos.data) ? (datos.data as TutorialBelly[]) : []
}

export async function contratarAdicional(id: number, cantidad: number): Promise<CuentaEmpresa> {
  const datos = await solicitar(`/v1/empresa/adicionales/${id}`, { method: 'PUT', cuerpo: { cantidad }, conToken: true })
  return datos.data as CuentaEmpresa
}

export async function listarPagosOperador(): Promise<PagoBelly[]> {
  const datos = await solicitar('/v1/configuracion/pagos', { method: 'GET', conToken: true })
  return Array.isArray(datos.data) ? (datos.data as PagoBelly[]) : []
}

export async function registrarPago(cuerpo: Partial<PagoBelly> & { id_empresa: number; monto: number }): Promise<PagoBelly> {
  const datos = await solicitar('/v1/configuracion/pagos', { method: 'POST', cuerpo, conToken: true })
  return datos.data as PagoBelly
}

export async function marcarPago(id: number, cuerpo: Partial<PagoBelly>): Promise<PagoBelly> {
  const datos = await solicitar(`/v1/configuracion/pagos/${id}`, { method: 'PUT', cuerpo, conToken: true })
  return datos.data as PagoBelly
}

export async function leerCuentaEmpresa(): Promise<CuentaEmpresa> {
  const datos = await solicitar('/v1/empresa/pagos', { method: 'GET', conToken: true })
  return datos.data as CuentaEmpresa
}

/** El admin apaga o vuelve a prender la renovación automática de su plan. */
export async function cambiarRenovacion(renovar: boolean): Promise<EstadoCuenta> {
  const datos = await solicitar('/v1/empresa/suscripcion/renovacion', { method: 'PUT', cuerpo: { renovar }, conToken: true })
  return datos.data as EstadoCuenta
}

export type EventoSuscripcion = {
  id: number
  tipo: string
  detalle: string | null
  id_pago: number | null
  fecha: string | null
}

export type SuscripcionOperador = {
  estado: EstadoCuenta
  cobro_mensual: { monto: number; moneda: string; id_plan: number; plan: string }
  dias_gracia: number
  eventos: EventoSuscripcion[]
}

export type AccionSuscripcion = 'extender-prueba' | 'pagar' | 'suspender' | 'reactivar' | 'cancelar' | 'renovacion'

export async function leerSuscripcionEmpresa(idEmpresa: number): Promise<SuscripcionOperador> {
  const datos = await solicitar(`/v1/configuracion/empresas/${idEmpresa}/suscripcion`, { method: 'GET', conToken: true })
  return datos.data as SuscripcionOperador
}

export async function accionSuscripcion(
  idEmpresa: number,
  accion: AccionSuscripcion,
  cuerpo: Record<string, unknown> = {},
): Promise<SuscripcionOperador> {
  const datos = await solicitar(`/v1/configuracion/empresas/${idEmpresa}/suscripcion/${accion}`, {
    method: 'POST',
    cuerpo,
    conToken: true,
  })
  return datos.data as SuscripcionOperador
}

export async function leerCupoEmpresa(): Promise<CupoEmpresa> {
  const datos = await solicitar('/v1/empresa/cupo', { method: 'GET', conToken: true })
  return datos.data as CupoEmpresa
}

export async function leerCostosWhatsapp(): Promise<CostosWhatsapp> {
  const datos = await solicitar(`${RUTA_WHATSAPP}/costos`, { method: 'GET', conToken: true })
  return datos.data as CostosWhatsapp
}

export async function leerEstadoWhatsapp(): Promise<EstadoWhatsapp> {
  const datos = await solicitar(RUTA_WHATSAPP, { method: 'GET', conToken: true })
  return datos.data as EstadoWhatsapp
}

export async function guardarAppMeta(metaAppId: string, appSecret: string): Promise<EstadoWhatsapp> {
  const datos = await solicitar(`${RUTA_WHATSAPP}/app-meta`, {
    method: 'PUT',
    cuerpo: { meta_app_id: metaAppId, app_secret: appSecret },
    conToken: true,
  })
  return datos.data as EstadoWhatsapp
}

export async function regenerarTokenWebhook(): Promise<EstadoWhatsapp> {
  const datos = await solicitar(`${RUTA_WHATSAPP}/regenerar-token`, { method: 'POST', conToken: true })
  return datos.data as EstadoWhatsapp
}

export async function desconectarWhatsapp(): Promise<EstadoWhatsapp> {
  const datos = await solicitar(RUTA_WHATSAPP, { method: 'DELETE', conToken: true })
  return datos.data as EstadoWhatsapp
}

export async function conectarNumeroWhatsapp(numero: DatosNumeroWhatsapp): Promise<EstadoWhatsapp> {
  const datos = await solicitar(`${RUTA_WHATSAPP}/numeros`, { method: 'POST', cuerpo: numero, conToken: true })
  return datos.data as EstadoWhatsapp
}

export async function desconectarNumeroWhatsapp(id: number): Promise<EstadoWhatsapp> {
  const datos = await solicitar(`${RUTA_WHATSAPP}/numeros/${id}`, { method: 'DELETE', conToken: true })
  return datos.data as EstadoWhatsapp
}

export type TipoPaso =
  | 'inicio'
  | 'mensaje'
  | 'botones'
  | 'lista'
  | 'pregunta'
  | 'formulario'
  | 'condicion'
  | 'horario'
  | 'variable'
  | 'asesor'
  | 'ia'
  | 'fin'
  | 'espera'
  | 'programado'
  | 'ubicacion'
  | 'temperatura'
  | 'dividir'
  | 'catalogo'

export type DatosPaso = Record<string, unknown>

export type PasoFlujo = {
  id: string
  tipo: TipoPaso
  x: number
  y: number
  datos: DatosPaso
}

export type ConexionFlujo = {
  id: string
  desde: string
  salida: string
  hacia: string
}

export type DefinicionFlujo = {
  nodos: PasoFlujo[]
  conexiones: ConexionFlujo[]
}

export type ResumenFlujo = {
  id: number
  nombre: string
  descripcion: string | null
  activo: boolean
  pasos: number
  mensajes?: number
  conversaciones_activas: number
  estadisticas: { total: number; derivadas: number; terminadas: number }
  actualizado: string | null
}

export type Flujo = {
  id: number
  nombre: string
  descripcion: string | null
  activo: boolean
  definicion: DefinicionFlujo
  actualizado: string | null
  pausado_por_errores?: boolean
}

export type ProblemaFlujo = { nodo: string | null; mensaje: string }

export type RevisionFlujo = { errores: ProblemaFlujo[]; avisos: ProblemaFlujo[] }

export type MensajeBot =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'imagen'; url: string; texto: string }
  | { tipo: 'video'; url: string; texto: string }
  | { tipo: 'audio'; url: string }
  | { tipo: 'documento'; url: string; nombre: string }
  | { tipo: 'ubicacion'; latitud: number; longitud: number; nombre: string; direccion: string }
  | { tipo: 'pausa'; segundos: number }
  | { tipo: 'espera'; segundos: number }
  | {
      tipo: 'recordatorio'
      mensajes: MensajeBot[]
      plantilla: { template_id: string; template_name: string; language: string; parameters: string[] } | null
    }
  | { tipo: 'botones'; texto: string; botones: { id: string; titulo: string }[] }
  | { tipo: 'lista'; texto: string; boton: string; opciones: { id: string; titulo: string; descripcion: string }[] }
  | { tipo: 'asignar'; modo: 'mantener' | 'elegir'; asesor_id: number }
  | { tipo: 'ia'; id_agente: number | null }
  | { tipo: 'temperatura'; valor: 'frio' | 'tibio' | 'caliente' }

export type EstadoBot = {
  estado: 'activa' | 'esperando' | 'terminada' | 'derivada'
  nodo: string | null
  variables: Record<string, string>
  intentos: number
  /** Segundos que faltan para que el flujo siga solo (espera o cliente que no responde). */
  reanudar_en?: number | null
}

export type ResultadoSimulacion = { mensajes: MensajeBot[]; estado: EstadoBot }

const RUTA_FLUJOS = '/v1/flujos'

export async function listarFlujos(): Promise<ResumenFlujo[]> {
  const datos = await solicitar(RUTA_FLUJOS, { method: 'GET', conToken: true })
  return (datos.data as ResumenFlujo[] | undefined) ?? []
}

export async function leerFlujo(id: number): Promise<Flujo> {
  const datos = await solicitar(`${RUTA_FLUJOS}/${id}`, { method: 'GET', conToken: true })
  return datos.data as Flujo
}

export async function crearFlujo(nombre: string, descripcion: string): Promise<Flujo> {
  const datos = await solicitar(RUTA_FLUJOS, { method: 'POST', cuerpo: { nombre, descripcion }, conToken: true })
  return datos.data as Flujo
}

export async function guardarFlujo(
  id: number,
  cambios: { nombre?: string; descripcion?: string; definicion?: DefinicionFlujo },
): Promise<Flujo> {
  const datos = await solicitar(`${RUTA_FLUJOS}/${id}`, { method: 'PUT', cuerpo: cambios, conToken: true })
  return datos.data as Flujo
}

export async function cambiarEstadoFlujo(id: number, activo: boolean, forzar = false): Promise<Flujo> {
  const datos = await solicitar(`${RUTA_FLUJOS}/${id}/estado`, { method: 'PUT', cuerpo: { activo, forzar }, conToken: true })
  return datos.data as Flujo
}

export type PlantillaFlujo = {
  clave: string
  nombre: string
  descripcion: string
  categoria: string
  pasos: number
  mensajes: number
  usa_ia: boolean
  usa_turnos: boolean
  definicion: DefinicionFlujo
}

export type LibreriaFlujos = { categorias: Record<string, string>; plantillas: PlantillaFlujo[] }

export async function leerPlantillasFlujo(): Promise<LibreriaFlujos> {
  const datos = await solicitar(`${RUTA_FLUJOS}/plantillas`, { method: 'GET', conToken: true })
  return datos.data as LibreriaFlujos
}

export async function usarPlantillaFlujo(clave: string, nombre: string): Promise<Flujo> {
  const datos = await solicitar(`${RUTA_FLUJOS}/plantillas/${clave}`, { method: 'POST', cuerpo: { nombre }, conToken: true })
  return datos.data as Flujo
}

export async function duplicarFlujo(id: number): Promise<Flujo> {
  const datos = await solicitar(`${RUTA_FLUJOS}/${id}/duplicar`, { method: 'POST', conToken: true })
  return datos.data as Flujo
}

export async function eliminarFlujo(id: number): Promise<void> {
  await solicitar(`${RUTA_FLUJOS}/${id}`, { method: 'DELETE', conToken: true })
}

export async function revisarFlujo(definicion: DefinicionFlujo): Promise<RevisionFlujo> {
  const datos = await solicitar(`${RUTA_FLUJOS}/validar`, { method: 'POST', cuerpo: { definicion }, conToken: true })
  return datos.data as RevisionFlujo
}

export async function simularFlujo(cuerpo: {
  definicion: DefinicionFlujo
  estado?: EstadoBot
  entrada?: { texto?: string; respuesta_id?: string; reanudar?: boolean }
  nombre?: string
}): Promise<ResultadoSimulacion> {
  const datos = await solicitar(`${RUTA_FLUJOS}/simular`, { method: 'POST', cuerpo, conToken: true })
  return datos.data as ResultadoSimulacion
}

export type AsesorFlujo = { id: number; nombre: string; chats_abiertos: number }

/** Personas de la empresa que pueden atender chats (para elegirlas en el reparto). */
export async function listarAsesoresFlujo(): Promise<AsesorFlujo[]> {
  const datos = await solicitar(`${RUTA_FLUJOS}/asesores`, { method: 'GET', conToken: true })
  return (datos.data as AsesorFlujo[] | undefined) ?? []
}

export type ResumenBot = {
  flujo: string
  estado: 'activa' | 'esperando' | 'terminada' | 'derivada'
  ruta: string[]
  datos: { clave: string; valor: string }[]
  actualizado: string | null
}

/** Lo que el bot recogió en una conversación (null si el bot no participó). */
export type CampoRegistroFlujo = { clave: string; etiqueta: string; valor: string }

export type RegistroFlujo = {
  id: number
  id_conversacion: number | null
  nombre_flujo: string
  cliente_nombre: string
  telefono: string
  origen: 'formulario' | 'pregunta' | 'asistente'
  paso: string
  campos: CampoRegistroFlujo[]
  texto: string
  creado: string
}

export type ListaRegistrosFlujo = { registros: RegistroFlujo[]; total: number; pagina: number }

export async function listarRegistrosFlujo(filtros: { flujo?: number; q?: string; pagina?: number }): Promise<ListaRegistrosFlujo> {
  const params = new URLSearchParams()
  if (filtros.flujo) params.set('flujo', String(filtros.flujo))
  if (filtros.q) params.set('q', filtros.q)
  if (filtros.pagina) params.set('pagina', String(filtros.pagina))
  const consulta = params.toString()
  const datos = await solicitar(`${RUTA_FLUJOS}/registros${consulta ? `?${consulta}` : ''}`, { method: 'GET', conToken: true })
  const lista = datos.data as ListaRegistrosFlujo | undefined
  return lista ?? { registros: [], total: 0, pagina: 1 }
}

export async function exportarRegistrosFlujo(filtros: { flujo?: number; q?: string }): Promise<{ csv: string; nombre: string }> {
  const params = new URLSearchParams()
  if (filtros.flujo) params.set('flujo', String(filtros.flujo))
  if (filtros.q) params.set('q', filtros.q)
  const consulta = params.toString()
  const datos = await solicitar(`${RUTA_FLUJOS}/registros/exportar${consulta ? `?${consulta}` : ''}`, { method: 'GET', conToken: true })
  return datos.data as { csv: string; nombre: string }
}

export async function leerResumenBot(idConversacion: number): Promise<ResumenBot | null> {
  const datos = await solicitar(`/v1/bot/conversaciones/${idConversacion}/resumen`, { method: 'GET', conToken: true })
  return (datos.data as ResumenBot | null | undefined) ?? null
}

export type TipoArchivoFlujo = 'imagen' | 'video' | 'audio' | 'documento'

export type ArchivoSubido = { url: string; nombre: string; tipo: TipoArchivoFlujo; tamano: number }

export async function subirArchivoFlujo(archivo: File, tipo: TipoArchivoFlujo): Promise<ArchivoSubido> {
  const formulario = new FormData()
  formulario.append('archivo', archivo)
  formulario.append('tipo', tipo)
  const datos = await solicitar(`${RUTA_FLUJOS}/archivos`, { method: 'POST', formulario, conToken: true })
  return datos.data as ArchivoSubido
}

const RUTA_ASESORES = '/v1/asesores'

export type Asesor = {
  id: number
  usuario: string
  nombre: string
  correo: string | null
  celular: string | null
  foto: string | null
  rol: string | null
  estado: string | null
  activo: boolean
  chats_abiertos: number
  creado: string | null
}

export type DatosAsesor = {
  nombres: string
  apellidos: string
  usuario: string
  password: string
  correo: string
  celular: string
}

export async function leerAsesores(): Promise<Asesor[]> {
  const datos = await solicitar(RUTA_ASESORES, { method: 'GET', conToken: true })
  return (datos.data as Asesor[] | undefined) ?? []
}

export async function crearAsesor(datos: DatosAsesor): Promise<Asesor> {
  const respuesta = await solicitar(RUTA_ASESORES, { method: 'POST', cuerpo: datos, conToken: true })
  return respuesta.data as Asesor
}

export async function cambiarEstadoAsesor(id: number, activo: boolean): Promise<Asesor> {
  const respuesta = await solicitar(`${RUTA_ASESORES}/${id}/estado`, { method: 'PUT', cuerpo: { activo }, conToken: true })
  return respuesta.data as Asesor
}

export async function subirFotoAsesor(id: number, archivo: File): Promise<Asesor> {
  const formulario = new FormData()
  formulario.append('foto', archivo)
  const respuesta = await solicitar(`${RUTA_ASESORES}/${id}/foto`, { method: 'POST', formulario, conToken: true })
  return respuesta.data as Asesor
}

const RUTA_REPARTO = '/v1/reparto'

export type EstrategiaReparto = 'equitativo' | 'rotativo' | 'menos_carga' | 'prioridad'

export type TipoNodoReparto =
  | 'inicio'
  | 'asesor_previo'
  | 'horario'
  | 'cliente'
  | 'origen'
  | 'numero'
  | 'palabras'
  | 'dividir'
  | 'turnos_grupos'
  | 'repartir'
  | 'persona'
  | 'agente_ia'
  | 'flujo_bot'

export type TramoHorario = { id: string; nombre: string; dias: number[]; desde: string; hasta: string }

export type NodoReparto = {
  id: string
  tipo: TipoNodoReparto
  x: number
  y: number
  datos: Record<string, unknown>
}

export type ConexionReparto = { id: string; desde: string; salida: string; hacia: string }

export type DefinicionReparto = { nodos: NodoReparto[]; conexiones: ConexionReparto[] }

export type ProblemaReparto = { nodo: string | null; mensaje: string }

export type RevisionReparto = { errores: ProblemaReparto[]; avisos: ProblemaReparto[] }

export type TipoGrupoAtencion = 'general' | 'turno'

export type GrupoAtencion = {
  id: number
  nombre: string
  descripcion: string | null
  color: string
  tipo: TipoGrupoAtencion
  turno_dias: number[]
  turno_desde: string | null
  turno_hasta: string | null
  miembros: number[]
}

export type DatosGrupoAtencion = {
  nombre: string
  descripcion: string
  color: string
  tipo: TipoGrupoAtencion
  turno_dias: number[]
  turno_desde: string
  turno_hasta: string
  miembros: number[]
}

export type ResumenAgente = { id: number; nombre: string; activo: boolean; listo: boolean }

export type RepartoCompleto = {
  definicion: DefinicionReparto
  /** True solo si la empresa ya guardó el lienzo (no la plantilla por defecto). */
  configurado: boolean
  revision: RevisionReparto
  grupos: GrupoAtencion[]
  asesores: { id: number; nombre: string; activo: boolean }[]
  personas: { id: number; nombre: string; es_admin: boolean }[]
  agentes: ResumenAgente[]
  flujos?: { id: number; nombre: string; activo: boolean }[]
  numeros?: NumeroConectado[]
}

export type PruebaReparto = {
  cliente: 'nuevo' | 'recurrente'
  origen: 'anuncio' | 'directo'
  id_app?: number
  texto: string
  cuando: string
  definicion?: DefinicionReparto
}

export type ResultadoPrueba = {
  tipo: 'asesor' | 'agente' | 'flujo' | 'ninguno'
  id_usuario: number | null
  id_agente: number | null
  id_flujo?: number | null
  nombre: string | null
  nodo: string | null
  motivo: 'asesor_previo' | 'repartir' | 'persona' | 'flujo_bot' | 'agente' | 'respaldo' | 'nadie'
  grupo_reparto?: string | null
  ruta: string[]
  pasos: string[]
}

export async function leerReparto(): Promise<RepartoCompleto> {
  const respuesta = await solicitar(RUTA_REPARTO, { method: 'GET', conToken: true })
  return respuesta.data as RepartoCompleto
}

export async function guardarReparto(definicion: DefinicionReparto): Promise<{ definicion: DefinicionReparto; revision: RevisionReparto }> {
  const respuesta = await solicitar(RUTA_REPARTO, { method: 'PUT', cuerpo: { definicion }, conToken: true })
  return respuesta.data as { definicion: DefinicionReparto; revision: RevisionReparto }
}

export async function revisarReparto(definicion: DefinicionReparto): Promise<RevisionReparto> {
  const respuesta = await solicitar(`${RUTA_REPARTO}/revisar`, { method: 'POST', cuerpo: { definicion }, conToken: true })
  return respuesta.data as RevisionReparto
}

export async function probarReparto(datos: PruebaReparto): Promise<ResultadoPrueba> {
  const respuesta = await solicitar(`${RUTA_REPARTO}/probar`, { method: 'POST', cuerpo: datos, conToken: true })
  return respuesta.data as ResultadoPrueba
}

export async function leerGruposAtencion(): Promise<GrupoAtencion[]> {
  const respuesta = await solicitar(`${RUTA_REPARTO}/grupos`, { method: 'GET', conToken: true })
  return (respuesta.data as GrupoAtencion[] | undefined) ?? []
}

export async function guardarGrupoAtencion(datos: DatosGrupoAtencion, id?: number): Promise<GrupoAtencion> {
  const respuesta = await solicitar(id ? `${RUTA_REPARTO}/grupos/${id}` : `${RUTA_REPARTO}/grupos`, {
    method: id ? 'PUT' : 'POST',
    cuerpo: datos,
    conToken: true,
  })
  return respuesta.data as GrupoAtencion
}

export async function eliminarGrupoAtencion(id: number): Promise<void> {
  await solicitar(`${RUTA_REPARTO}/grupos/${id}`, { method: 'DELETE', conToken: true })
}

const RUTA_IA = '/v1/ia'

export type TonoAgente = 'amable' | 'formal' | 'directo' | 'divertido'

export type ConexionIa = { conectada: boolean; pista: string | null; verificada_at: string | null }

export type LlaveIa = { id: number; nombre: string; pista: string; verificada_at: string | null }

export const COLORES_AGENTE = ['#c026d3', '#00a884', '#2563eb', '#ea580c', '#0d9488', '#7c3aed', '#e11d48', '#ca8a04'] as const

export type AgenteIa = {
  id: number
  nombre: string
  color: string
  id_llave: number | null
  activo: boolean
  modelo: string
  instrucciones: string
  tono: TonoAgente
  usar_catalogo: boolean
  max_respuestas: number
  palabras_traspaso: string[]
  mensaje_traspaso: string
  temperatura: number
  herramientas: HerramientasIa
}

export type TipoCampoIa = 'identificador' | 'dato'
export type FormatoCampoIa = 'texto' | 'numero'

export type CampoIa = { clave: string; etiqueta: string; tipo: TipoCampoIa; formato: FormatoCampoIa; prefijo: number | null }

export type HerramientasIa = {
  activo: boolean
  campos: CampoIa[]
  leer_fotos: boolean
  enviar_fotos: boolean
  stock_visible: boolean
  venta_mayor: boolean
  registrar_faltantes: boolean
  nombre_faltantes: string
  mensaje_sin_resultado: string
  mensaje_solo_menor: string
  mensaje_compra: string
}

export type PlantillaIa = { nombre: string; descripcion: string; config: HerramientasIa }

/** conectado: un paso del reparto lo usa · suelto: está en el lienzo pero ningún camino llega · todos: sin reparto en el plan, atiende los chats nuevos. */
export type UsoRepartoIa = 'conectado' | 'suelto' | 'todos' | 'no'

export type ResumenAgenteIa = AgenteIa & { conocimientos: number; atendidos_hoy: number; en_reparto: UsoRepartoIa }

export type FichaConocimiento = { id: number; titulo: string; contenido: string; actualizado: string | null }

export type DetalleAgenteIa = AgenteIa & { conocimiento: FichaConocimiento[] }

export type DatosAgenteIa = Omit<AgenteIa, 'id'>

export type EstadoIa = {
  conexion: ConexionIa
  llaves: LlaveIa[]
  reparto_en_plan: boolean
  agentes: ResumenAgenteIa[]
  modelos: string[]
  tonos: TonoAgente[]
  plantillas: Record<string, PlantillaIa>
  pendientes: number
}

/** foto_id identifica una foto del chat de prueba; imagen (data URL) solo va la primera vez. */
export type LineaCharla = { rol: 'cliente' | 'asistente'; texto: string; foto_id?: string; imagen?: string }

/** Lo que el asistente fue sabiendo en el chat de prueba; se devuelve tal cual en el siguiente mensaje. */
export type ContextoIa = Record<string, unknown>

export type ResumenAtencionIa = {
  datos: { etiqueta: string; valor: string }[]
  fuente: string | null
  busca: string | null
  cotizados: { id: number; nombre: string; marca?: string; precio: string; tipo_venta: string }[]
  pedido: { producto: string; precio: string; tipo_venta: string; cantidad: string } | null
  motivo: string | null
  tipo: string | null
}

export type RespuestaPruebaIa = {
  respuesta: string | null
  traspaso: string | null
  fotos: { url: string; texto: string }[]
  lecturas: Record<string, string>
  registro: string[]
  contexto: ContextoIa
  resumen: ResumenAtencionIa | null
}

export type ResumenChatIa = ResumenAtencionIa & { agente: string; estado: string; actualizado: string | null }

export type ReferenciaIa = { id: number; campo: string; valor: string; datos: Record<string, string>; actualizado: string | null }

export type ListaReferenciasIa = { filas: ReferenciaIa[]; total: number; por_pagina: number; campos: CampoIa[] }

export type EstadoPendienteIa = 'pendiente' | 'registrado' | 'descartado'

export type PendienteIa = {
  id: number
  id_conversacion: number | null
  fecha: string
  telefono: string | null
  cliente: string | null
  campo: string
  valor: string
  datos: Record<string, string>
  busca: string | null
  estado: EstadoPendienteIa
}

export type ResultadoImportacionIa = { nuevos: number; actualizados: number; errores: number; detalle_errores: string[] }

export async function leerEstadoIa(): Promise<EstadoIa> {
  const respuesta = await solicitar(RUTA_IA, { method: 'GET', conToken: true })
  return respuesta.data as EstadoIa
}

export async function conectarOpenAi(apiKey: string, nombre?: string): Promise<ConexionIa & { llaves?: LlaveIa[] }> {
  const respuesta = await solicitar(`${RUTA_IA}/conexion`, { method: 'PUT', cuerpo: { api_key: apiKey, nombre }, conToken: true })
  return respuesta.data as ConexionIa & { llaves?: LlaveIa[] }
}

export async function eliminarLlaveIa(id: number): Promise<void> {
  await solicitar(`${RUTA_IA}/llaves/${id}`, { method: 'DELETE', conToken: true })
}

export async function desconectarOpenAi(): Promise<void> {
  await solicitar(`${RUTA_IA}/conexion`, { method: 'DELETE', conToken: true })
}

export async function leerAgenteIa(id: number): Promise<DetalleAgenteIa> {
  const respuesta = await solicitar(`${RUTA_IA}/agentes/${id}`, { method: 'GET', conToken: true })
  return respuesta.data as DetalleAgenteIa
}

export async function guardarAgenteIa(datos: Partial<DatosAgenteIa>, id?: number): Promise<DetalleAgenteIa> {
  const respuesta = await solicitar(id ? `${RUTA_IA}/agentes/${id}` : `${RUTA_IA}/agentes`, {
    method: id ? 'PUT' : 'POST',
    cuerpo: datos,
    conToken: true,
  })
  return respuesta.data as DetalleAgenteIa
}

export async function eliminarAgenteIa(id: number): Promise<void> {
  await solicitar(`${RUTA_IA}/agentes/${id}`, { method: 'DELETE', conToken: true })
}

export async function guardarFichaConocimiento(
  idAgente: number,
  datos: { titulo: string; contenido: string },
  id?: number,
): Promise<FichaConocimiento[]> {
  const respuesta = await solicitar(id ? `${RUTA_IA}/agentes/${idAgente}/conocimiento/${id}` : `${RUTA_IA}/agentes/${idAgente}/conocimiento`, {
    method: id ? 'PUT' : 'POST',
    cuerpo: datos,
    conToken: true,
  })
  return (respuesta.data as FichaConocimiento[] | undefined) ?? []
}

export async function eliminarFichaConocimiento(idAgente: number, id: number): Promise<FichaConocimiento[]> {
  const respuesta = await solicitar(`${RUTA_IA}/agentes/${idAgente}/conocimiento/${id}`, { method: 'DELETE', conToken: true })
  return (respuesta.data as FichaConocimiento[] | undefined) ?? []
}

export async function probarAgenteIa(id: number, charla: LineaCharla[], contexto: ContextoIa | null): Promise<RespuestaPruebaIa> {
  const respuesta = await solicitar(`${RUTA_IA}/agentes/${id}/probar`, { method: 'POST', cuerpo: { charla, contexto }, conToken: true })
  return respuesta.data as RespuestaPruebaIa
}

export async function leerReferenciasIa(q: string, pagina: number): Promise<ListaReferenciasIa> {
  const params = new URLSearchParams({ q, pagina: String(pagina) })
  const respuesta = await solicitar(`${RUTA_IA}/referencias?${params}`, { method: 'GET', conToken: true })
  return respuesta.data as ListaReferenciasIa
}

export async function guardarReferenciaIa(datos: { campo: string; valor: string; datos: Record<string, string> }): Promise<void> {
  await solicitar(`${RUTA_IA}/referencias`, { method: 'POST', cuerpo: datos, conToken: true })
}

export async function eliminarReferenciaIa(id: number): Promise<void> {
  await solicitar(`${RUTA_IA}/referencias/${id}`, { method: 'DELETE', conToken: true })
}

/** Excel (.xlsx) o CSV. */
export async function importarReferenciasIa(archivo: File): Promise<ResultadoImportacionIa> {
  const formulario = new FormData()
  formulario.append('archivo', archivo)
  const respuesta = await solicitar(`${RUTA_IA}/referencias/importar`, { method: 'POST', formulario, conToken: true })
  return respuesta.data as ResultadoImportacionIa
}

export async function leerPendientesIa(estado: EstadoPendienteIa): Promise<PendienteIa[]> {
  const respuesta = await solicitar(`${RUTA_IA}/pendientes?estado=${estado}`, { method: 'GET', conToken: true })
  return (respuesta.data as PendienteIa[] | undefined) ?? []
}

export async function registrarPendienteIa(id: number, datos: Record<string, string>): Promise<void> {
  await solicitar(`${RUTA_IA}/pendientes/${id}/registrar`, { method: 'POST', cuerpo: { datos }, conToken: true })
}

export async function descartarPendienteIa(id: number): Promise<void> {
  await solicitar(`${RUTA_IA}/pendientes/${id}/descartar`, { method: 'POST', cuerpo: {}, conToken: true })
}

export async function leerResumenIa(idConversacion: number): Promise<ResumenChatIa | null> {
  const respuesta = await solicitar(`${RUTA_IA}/conversaciones/${idConversacion}/resumen`, { method: 'GET', conToken: true })
  return (respuesta.data as ResumenChatIa | null | undefined) ?? null
}

const RUTA_CATALOGO = '/v1/catalogo'

export type FamiliaProducto = {
  id: number
  nombre: string
  descripcion: string | null
  imagen_url: string | null
  orden: number
  activo: boolean
  total_productos: number
}

export type DetalleProducto = { nombre: string; valor: string }

export type DisponibilidadProducto = 'disponible' | 'agotado' | 'pedido'
export type TipoItemCatalogo = 'producto' | 'servicio'

export type Producto = {
  id: number
  id_familia: number | null
  familia: string | null
  nombre: string
  tipo: TipoItemCatalogo
  descripcion: string | null
  resumen: string | null
  codigo: string | null
  marca: string | null
  precio: number | null
  precio_oferta: number | null
  moneda: string
  unidad: string | null
  imagen_url: string | null
  imagenes: string[]
  detalles: DetalleProducto[]
  variantes: VarianteProducto[]
  etiqueta: string | null
  disponibilidad: DisponibilidadProducto
  destacado: boolean
  visible_catalogo: boolean
  orden: number
  activo: boolean
  stock: number | null
  vende_mayor: boolean
  precio_mayor: number | null
  mayor_desde: number | null
  equivalentes: string | null
  aplica_a: Record<string, string>[]
}

export type DatosFamilia = { nombre: string; descripcion: string; imagen_url: string }

export type DatosProducto = {
  nombre: string
  tipo: TipoItemCatalogo
  id_familia: number | null
  precio: string
  precio_oferta: string
  moneda: string
  unidad: string
  codigo: string
  marca: string
  resumen: string
  descripcion: string
  imagen_url: string
  imagenes: string[]
  disponibilidad: DisponibilidadProducto
  destacado: boolean
  visible_catalogo: boolean
  detalles: DetalleProducto[]
  variantes: VarianteProducto[]
  etiqueta: string
  stock: string
  vende_mayor: boolean
  precio_mayor: string
  mayor_desde: string
  equivalentes: string
  aplica_a: Record<string, string>[]
}

export type BannerVitrina = {
  imagen_url: string
  estilo: 'completo'
  etiqueta: string
  titulo: string
  texto: string
  boton: string
  id_familia: number | null
  fondo: string
  burbuja: string
}

export type PromoVitrina = {
  titulo: string
  texto: string
  imagen_url: string
  fondo: string
  id_familia: number | null
}

export type LugarBloque =
  | 'cabecera'
  | 'despues_carrusel'
  | 'despues_promos'
  | 'despues_categorias'
  | 'despues_ofertas'
  | 'despues_destacados'
  | 'despues_productos'
  | 'despues_beneficios'
  | 'despues_nosotros'
  | 'antes_footer'
  | 'pie'
  | 'ficha'

export type TipoWidget =
  | 'texto'
  | 'imagen'
  | 'boton'
  | 'video'
  | 'franja'
  | 'columnas'
  | 'espacio'
  | 'html'

export type TamanoBloque = 's' | 'm' | 'l'
export type AnchoBloque = 'estrecho' | 'caja' | 'amplio' | 'completo'

export type DatosWidget = {
  titulo: string
  texto: string
  imagen_url: string
  boton: string
  enlace: string
  color: string
  fondo: string
  video: string
  alto: number
  /** Ancho libre 20–100. 0 = usa el preset (Chico/Medio/…). */
  ancho_pct: number
  tamano: TamanoBloque
  columnas: { titulo: string; texto: string }[]
}

export type BloqueHtmlVitrina = {
  id: string
  nombre: string
  tipo: TipoWidget
  html: string
  css: string
  donde: LugarBloque
  ancho: AnchoBloque
  activo: boolean
  datos: DatosWidget
}

export type SeoVitrina = {
  descripcion: string
  imagen_url: string
}

export type PaginaVitrina = {
  banners: BannerVitrina[]
  promos: PromoVitrina[]
  oferta: { activa: boolean; titulo: string; termina: string }
  secciones: { categorias: boolean; ofertas: boolean; destacados: boolean; nosotros: boolean }
  aviso: string
  sobre: string
  horario: string
  direccion: string
  entrega: string
  devoluciones: string
  instagram: string
  facebook: string
  tiktok: string
  carrito: boolean
  bloques: BloqueHtmlVitrina[]
  seo: SeoVitrina
}

export type VarianteProducto = { nombre: string; opciones: string[] }

export type Vitrina = {
  existe: boolean
  slug: string
  titulo: string
  eslogan: string
  color: string
  logo_url: string | null
  whatsapp: string | null
  /** True si el número es el de Meta conectado. */
  whatsapp_meta?: boolean
  mostrar_precios: boolean
  publicado: boolean
  pagina: PaginaVitrina
  enlace: string | null
}

export type DatosVitrina = {
  slug: string
  titulo: string
  eslogan: string
  color: string
  logo_url: string
  whatsapp: string
  mostrar_precios: boolean
  publicado: boolean
  pagina: PaginaVitrina
}

export type ProductoPublico = {
  id: number
  id_familia: number | null
  familia: string | null
  nombre: string
  tipo: TipoItemCatalogo
  resumen: string | null
  descripcion: string | null
  marca: string | null
  precio: number | null
  precio_oferta: number | null
  moneda: string
  unidad: string | null
  imagen_url: string | null
  imagenes: string[]
  detalles: DetalleProducto[]
  variantes: VarianteProducto[]
  etiqueta: string | null
  disponibilidad: DisponibilidadProducto
  destacado: boolean
}

export type VitrinaPublica = {
  titulo: string
  eslogan: string | null
  color: string
  logo_url: string | null
  whatsapp: string | null
  mostrar_precios: boolean
  pagina: PaginaVitrina
  familias: { id: number; nombre: string; imagen_url: string | null; total: number }[]
  productos: ProductoPublico[]
}

export async function leerFamilias(): Promise<FamiliaProducto[]> {
  const datos = await solicitar(`${RUTA_CATALOGO}/familias`, { method: 'GET', conToken: true })
  return ((datos.data as FamiliaProducto[] | undefined) ?? []).map(conMediaFamilia)
}

export async function guardarFamilia(datos: DatosFamilia, id?: number): Promise<FamiliaProducto> {
  const respuesta = await solicitar(id ? `${RUTA_CATALOGO}/familias/${id}` : `${RUTA_CATALOGO}/familias`, {
    method: id ? 'PUT' : 'POST',
    cuerpo: datos,
    conToken: true,
  })
  return conMediaFamilia(respuesta.data as FamiliaProducto)
}

export async function eliminarFamilia(id: number): Promise<void> {
  await solicitar(`${RUTA_CATALOGO}/familias/${id}`, { method: 'DELETE', conToken: true })
}

export async function leerProductos(): Promise<Producto[]> {
  const datos = await solicitar(`${RUTA_CATALOGO}/productos`, { method: 'GET', conToken: true })
  return ((datos.data as Producto[] | undefined) ?? []).map(conMediaProducto)
}

export async function guardarProducto(datos: DatosProducto, id?: number): Promise<Producto> {
  const respuesta = await solicitar(id ? `${RUTA_CATALOGO}/productos/${id}` : `${RUTA_CATALOGO}/productos`, {
    method: id ? 'PUT' : 'POST',
    cuerpo: datos,
    conToken: true,
  })
  return conMediaProducto(respuesta.data as Producto)
}

export async function cambiarEstadoProducto(id: number, activo: boolean): Promise<Producto> {
  const respuesta = await solicitar(`${RUTA_CATALOGO}/productos/${id}/estado`, { method: 'PUT', cuerpo: { activo }, conToken: true })
  return conMediaProducto(respuesta.data as Producto)
}

export async function eliminarProducto(id: number): Promise<void> {
  await solicitar(`${RUTA_CATALOGO}/productos/${id}`, { method: 'DELETE', conToken: true })
}

export type ResultadoImportacionCatalogo = {
  creados: number
  actualizados: number
  familias_creadas: number
  omitidos: number
  errores: string[]
}

/** Excel (.xlsx) o CSV con productos; crea las familias que falten. */
export async function importarProductos(archivo: File, actualizar: boolean): Promise<ResultadoImportacionCatalogo> {
  const formulario = new FormData()
  formulario.append('archivo', archivo)
  formulario.append('actualizar', actualizar ? '1' : '0')
  const respuesta = await solicitar(`${RUTA_CATALOGO}/productos/importar`, { method: 'POST', formulario, conToken: true })
  return respuesta.data as ResultadoImportacionCatalogo
}

export async function subirImagenProducto(archivo: File): Promise<string> {
  const formulario = new FormData()
  formulario.append('imagen', archivo)
  const respuesta = await solicitar(`${RUTA_CATALOGO}/productos/imagen`, { method: 'POST', formulario, conToken: true })
  return urlMedia((respuesta.data as { url: string }).url)
}

function conMediaVitrina(vitrina: Vitrina): Vitrina {
  const pagina = vitrina.pagina
  return {
    ...vitrina,
    logo_url: vitrina.logo_url ? urlMedia(vitrina.logo_url) : vitrina.logo_url,
    pagina: pagina
      ? {
          ...pagina,
          banners: (pagina.banners ?? []).map((banner) => ({ ...banner, imagen_url: urlMedia(banner.imagen_url) })),
          promos: (pagina.promos ?? []).map((promo) => ({ ...promo, imagen_url: urlMedia(promo.imagen_url) })),
          seo: pagina.seo ? { ...pagina.seo, imagen_url: urlMedia(pagina.seo.imagen_url) } : pagina.seo,
          bloques: (pagina.bloques ?? []).map((bloque) => ({
            ...bloque,
            datos: bloque.datos ? { ...bloque.datos, imagen_url: urlMedia(bloque.datos.imagen_url) } : bloque.datos,
          })),
        }
      : pagina,
  }
}

export async function leerVitrina(): Promise<Vitrina> {
  const datos = await solicitar(`${RUTA_CATALOGO}/vitrina`, { method: 'GET', conToken: true })
  return conMediaVitrina(datos.data as Vitrina)
}

export async function guardarVitrina(datos: DatosVitrina): Promise<Vitrina> {
  const respuesta = await solicitar(`${RUTA_CATALOGO}/vitrina`, { method: 'PUT', cuerpo: datos, conToken: true })
  return conMediaVitrina(respuesta.data as Vitrina)
}

export async function leerCatalogoPublico(slug: string): Promise<VitrinaPublica> {
  const datos = await solicitar(`/v1/publico/catalogo/${encodeURIComponent(slug)}`, { method: 'GET' })
  const catalogo = datos.data as VitrinaPublica
  return {
    ...catalogo,
    logo_url: catalogo.logo_url ? urlMedia(catalogo.logo_url) : catalogo.logo_url,
    familias: (catalogo.familias ?? []).map(conMediaFamilia),
    productos: (catalogo.productos ?? []).map(conMediaProducto),
    pagina: catalogo.pagina
      ? {
          ...catalogo.pagina,
          banners: (catalogo.pagina.banners ?? []).map((banner) => ({ ...banner, imagen_url: urlMedia(banner.imagen_url) })),
          promos: (catalogo.pagina.promos ?? []).map((promo) => ({ ...promo, imagen_url: urlMedia(promo.imagen_url) })),
          bloques: (catalogo.pagina.bloques ?? []).map((bloque) => ({
            ...bloque,
            datos: bloque.datos ? { ...bloque.datos, imagen_url: urlMedia(bloque.datos.imagen_url) } : bloque.datos,
          })),
        }
      : catalogo.pagina,
  }
}

export type PedidoCatalogo = {
  id: number
  id_cliente: number | null
  id_conversacion: number | null
  tienda: string | null
  cliente_nombre: string | null
  nota: string | null
  items: { cantidad: number; nombre: string; variante?: string | null; subtotal?: number | null }[]
  total: number | null
  moneda: string
  estado: 'nuevo' | 'atendido' | 'cerrado' | string
  texto: string | null
  created_at: string | null
}

export async function leerPedidosCatalogo(idCliente?: number): Promise<PedidoCatalogo[]> {
  const filtro = idCliente ? `?id_cliente=${idCliente}&limite=20` : ''
  const datos = await solicitar(`${RUTA_CATALOGO}/pedidos${filtro}`, { method: 'GET', conToken: true })
  return (datos.data as PedidoCatalogo[] | undefined) ?? []
}

export async function cambiarEstadoPedidoCatalogo(id: number, estado: string): Promise<PedidoCatalogo> {
  const respuesta = await solicitar(`${RUTA_CATALOGO}/pedidos/${id}/estado`, {
    method: 'PUT',
    cuerpo: { estado },
    conToken: true,
  })
  return respuesta.data as PedidoCatalogo
}

export async function leerLogoVitrina(): Promise<string | null> {
  const token = leerSesion()?.token
  const respuesta = await fetch(`${BASE}/v1/catalogo/vitrina/logo`, {
    headers: { Accept: 'image/*', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  if (!respuesta.ok) return null
  const blob = await respuesta.blob()
  if (!blob.type.startsWith('image/')) return null
  return URL.createObjectURL(blob)
}

const RUTA_CRM = '/v1/crm'

export type ResultadoEtapa = 'abierta' | 'ganada' | 'perdida'

export type EtapaEmbudo = { id: number; nombre: string; color: string; orden: number; resultado: ResultadoEtapa; total_clientes: number }

export type TipoCliente = { id: number; nombre: string; color: string; orden: number; total_clientes: number }

export type EtiquetaCliente = { id: number; nombre: string; color: string; total_clientes?: number }

export type MotivoCierreCrm = { id: number; nombre: string; color: string; orden: number; total_conversaciones: number }

export type AjustesCrm = { etapas: EtapaEmbudo[]; tipos: TipoCliente[]; etiquetas: EtiquetaCliente[]; motivos: MotivoCierreCrm[] }

export type ClienteCrm = {
  id: number
  nombre: string
  nombres: string | null
  apellidos: string | null
  telefono: string | null
  correo: string | null
  distrito: string | null
  notas: string | null
  id_etapa: number | null
  id_tipo: number | null
  etiquetas: EtiquetaCliente[]
  asesor_nombre: string | null
  id_responsable: number | null
  origen: OrigenCliente
  id_conversacion: number | null
  conversacion_activa: boolean
  ultimo_mensaje_cliente: string | null
  ventana_abierta: boolean
  creado: string
}

export type OrigenCliente = 'whatsapp' | 'catalogo' | 'manual' | 'importado'

export type FichaCliente = ClienteCrm & {
  conversaciones: { id: number; id_estado: number; created_at: string; updated_at: string | null; asesor_nombre: string | null }[]
}

export type ColumnaEmbudo = EtapaEmbudo & { total: number; clientes: ClienteCrm[] }

export type FiltrosClientes = {
  q?: string
  /** Uno o varios clientes concretos (p. ej. aviso de una cita). */
  id_cliente?: number | number[] | null
  id_etapa?: number | null
  id_tipo?: number | null
  /** Una etiqueta o varias (AND: debe tener todas). */
  id_etiqueta?: number | number[] | null
  ventana?: '' | 'abierta' | 'cerrada'
  /** Solo los clientes que atiende o atendió esa persona. */
  id_asesor?: number | null
}

export type CambiosCliente = Partial<{
  nombre: string
  apellido: string
  correo: string
  distrito: string
  notas: string
  id_etapa: number | null
  id_tipo: number | null
  etiquetas: number[]
}>

export type CambiosVarios = Partial<{ id_etapa: number | null; id_tipo: number | null; agregar_etiqueta: number; quitar_etiqueta: number }>

function parametrosFiltros(filtros: FiltrosClientes): URLSearchParams {
  const parametros = new URLSearchParams()
  if (filtros.q?.trim()) parametros.set('q', filtros.q.trim())
  if (filtros.id_etapa) parametros.set('id_etapa', String(filtros.id_etapa))
  if (filtros.id_tipo !== undefined && filtros.id_tipo !== null) parametros.set('id_tipo', String(filtros.id_tipo))
  if (Array.isArray(filtros.id_etiqueta) && filtros.id_etiqueta.length) {
    parametros.set('id_etiqueta', filtros.id_etiqueta.join(','))
  } else if (typeof filtros.id_etiqueta === 'number' && filtros.id_etiqueta > 0) {
    parametros.set('id_etiqueta', String(filtros.id_etiqueta))
  }
  if (filtros.ventana) parametros.set('ventana', filtros.ventana)
  if (filtros.id_asesor) parametros.set('id_asesor', String(filtros.id_asesor))
  if (Array.isArray(filtros.id_cliente) && filtros.id_cliente.length) {
    parametros.set('id_cliente', filtros.id_cliente.join(','))
  } else if (typeof filtros.id_cliente === 'number' && filtros.id_cliente > 0) {
    parametros.set('id_cliente', String(filtros.id_cliente))
  }
  return parametros
}

export async function leerAjustesCrm(): Promise<AjustesCrm> {
  const datos = await solicitar(`${RUTA_CRM}/ajustes`, { method: 'GET', conToken: true })
  const ajustes = datos.data as AjustesCrm
  return { ...ajustes, motivos: ajustes.motivos ?? [] }
}

export type DiasDashboard = 7 | 14 | 30

export type CuadrosDashboard = {
  sin_leer: number
  por_responder: number
  abiertos: number
  cerrados: number
  clientes: number
  nuevos: number
  ventana_abierta: number
  ganados: number
  perdidos: number
  equipo_activo?: number
  sin_asignar?: number
}

export type PuntoActividad = { fecha: string; recibidos: number; enviados: number; cerrados: number }

export type ParteDashboard = { id: number; nombre: string; color: string; total: number }

export type PendienteDashboard = {
  id: number
  nombre: string
  telefono: string | null
  preview: string | null
  fecha: string | null
  sin_leer: number
}

export type MiembroEquipoDashboard = {
  id: number
  nombre: string
  foto: string | null
  activo: boolean
  abiertos: number
  cerrados: number
  sin_leer: number
  clientes: number
}

export type OrigenDashboard = { id: string; nombre: string; color: string; total: number }

export type DashboardCrm = {
  rol: 'admin' | 'asesor'
  dias: number
  cuadros: CuadrosDashboard
  actividad: PuntoActividad[]
  origenes: OrigenDashboard[]
  embudo: ParteDashboard[]
  tipos: ParteDashboard[]
  motivos: ParteDashboard[]
  pendientes: PendienteDashboard[]
  equipo: MiembroEquipoDashboard[]
}

export async function leerDashboard(dias: DiasDashboard): Promise<DashboardCrm> {
  const datos = await solicitar(`${RUTA_CRM}/dashboard?dias=${dias}`, { method: 'GET', conToken: true })
  return datos.data as DashboardCrm
}

export async function leerClientesCrm(filtros: FiltrosClientes, pagina: number, porPagina = 25): Promise<{ filas: ClienteCrm[]; total: number }> {
  const parametros = parametrosFiltros(filtros)
  parametros.set('page', String(pagina))
  parametros.set('perPage', String(porPagina))
  const datos = await solicitar(`${RUTA_CRM}/clientes?${parametros}`, { method: 'GET', conToken: true })
  const filas = (datos.data as ClienteCrm[] | undefined) ?? []
  return { filas, total: datos.pagination?.total ?? filas.length }
}

export async function leerEmbudo(filtros: FiltrosClientes): Promise<ColumnaEmbudo[]> {
  const datos = await solicitar(`${RUTA_CRM}/clientes/tablero?${parametrosFiltros(filtros)}`, { method: 'GET', conToken: true })
  return (datos.data as ColumnaEmbudo[] | undefined) ?? []
}

export async function leerFichaCliente(id: number): Promise<FichaCliente> {
  const datos = await solicitar(`${RUTA_CRM}/clientes/${id}`, { method: 'GET', conToken: true })
  return datos.data as FichaCliente
}

export async function actualizarClienteCrm(id: number, cambios: CambiosCliente): Promise<FichaCliente> {
  const datos = await solicitar(`${RUTA_CRM}/clientes/${id}`, { method: 'PUT', cuerpo: cambios, conToken: true })
  return datos.data as FichaCliente
}

export async function actualizarVariosClientes(ids: number[], cambios: CambiosVarios): Promise<number> {
  const datos = await solicitar(`${RUTA_CRM}/clientes/varios`, { method: 'POST', cuerpo: { ids, cambios }, conToken: true })
  return (datos.data as { actualizados: number }).actualizados
}

export type NuevoCliente = {
  telefono: string
  codigo_pais: string
  nombre?: string
  apellido?: string
  correo?: string
  distrito?: string
  notas?: string
  id_etapa?: number | null
  id_tipo?: number | null
  etiquetas?: number[]
  id_responsable?: number | null
  abrir_chat?: boolean
}

export async function crearClienteCrm(cliente: NuevoCliente): Promise<FichaCliente & { aviso?: string }> {
  const datos = await solicitar(`${RUTA_CRM}/clientes`, { method: 'POST', cuerpo: cliente, conToken: true })
  return datos.data as FichaCliente & { aviso?: string }
}

export async function iniciarChatCliente(id: number, idApp?: number | null): Promise<{ id_conversacion: number; nueva: boolean }> {
  const datos = await solicitar(`${RUTA_CRM}/clientes/${id}/chat`, {
    method: 'POST',
    cuerpo: idApp ? { id_app: idApp } : undefined,
    conToken: true,
  })
  return datos.data as { id_conversacion: number; nueva: boolean }
}

export type CampoImportacion = 'telefono' | 'nombre' | 'apellido' | 'correo' | 'distrito' | 'etiquetas' | 'notas'

export type FilaImportacion = Partial<Record<CampoImportacion, string>> & { fila: number }

export type OpcionesImportacion = {
  codigo_pais: string
  duplicados: 'omitir' | 'actualizar'
  id_etapa?: number | null
  id_tipo?: number | null
  etiquetas?: number[]
  id_responsable?: number | null
}

export type ResultadoImportacion = {
  creados: number
  actualizados: number
  omitidos: number
  problemas: { fila: number; telefono: string; motivo: string }[]
}

export async function importarClientes(filas: FilaImportacion[], opciones: OpcionesImportacion): Promise<ResultadoImportacion> {
  const datos = await solicitar(`${RUTA_CRM}/clientes/importar`, { method: 'POST', cuerpo: { filas, opciones }, conToken: true })
  return datos.data as ResultadoImportacion
}

export type ClaseAjuste = 'etapas' | 'tipos' | 'etiquetas' | 'motivos'

export type DatosAjuste = { nombre: string; color: string; resultado?: ResultadoEtapa }

export async function guardarAjusteCrm<T>(clase: ClaseAjuste, datos: DatosAjuste, id?: number): Promise<T[]> {
  const respuesta = await solicitar(id ? `${RUTA_CRM}/${clase}/${id}` : `${RUTA_CRM}/${clase}`, {
    method: id ? 'PUT' : 'POST',
    cuerpo: datos,
    conToken: true,
  })
  return (respuesta.data as T[] | undefined) ?? []
}

export async function ordenarAjusteCrm<T>(clase: 'etapas' | 'tipos' | 'motivos', ids: number[]): Promise<T[]> {
  const respuesta = await solicitar(`${RUTA_CRM}/${clase}/orden`, { method: 'PUT', cuerpo: { ids }, conToken: true })
  return (respuesta.data as T[] | undefined) ?? []
}

export async function eliminarAjusteCrm<T>(clase: ClaseAjuste, id: number, moverA?: number): Promise<T[]> {
  const sufijo = moverA ? `?mover_a=${moverA}` : ''
  const respuesta = await solicitar(`${RUTA_CRM}/${clase}/${id}${sufijo}`, { method: 'DELETE', conToken: true })
  return (respuesta.data as T[] | undefined) ?? []
}

const RUTA_ENVIOS = '/v1/envios'

export type ModoEnvio = 'texto' | 'plantilla'

export type EstadoEnvio = 'enviando' | 'terminado' | 'cancelado'

export type EstadoDestinatario = 'pendiente' | 'enviando' | 'enviado' | 'fallido' | 'omitido'

export type PlantillaEnvio = { id: string; name: string; language: string; parametros: string[]; vista: string }

export type ResumenEnvio = {
  id: number
  nombre: string
  modo: ModoEnvio
  mensaje: string | null
  plantilla: PlantillaEnvio | null
  filtros: FiltrosClientes
  estado: EstadoEnvio
  creador: string | null
  creado: string
  terminado: string | null
  total: number
  resumen: { pendiente: number; enviado: number; fallido: number; omitido: number }
}

export type DestinatarioEnvio = {
  id: number
  id_cliente: number
  id_conversacion: number | null
  nombre: string
  telefono: string | null
  estado: EstadoDestinatario
  detalle: string | null
  enviado_at: string | null
}

export type DetalleEnvio = ResumenEnvio & { destinatarios: DestinatarioEnvio[] }

export type ClienteAudiencia = {
  id: number
  nombre: string
  telefono: string | null
  id_etapa: number | null
}

export type AudienciaEnvio = {
  total: number
  en_ventana: number
  fuera_ventana: number
  bloqueados: number
  /** Muestra de a quién llegaría (según el modo, si se envió). */
  clientes?: ClienteAudiencia[]
  muestra?: number
}

export type DatosEnvio = {
  nombre: string
  modo: ModoEnvio
  mensaje?: string
  plantilla?: PlantillaEnvio
  filtros: FiltrosClientes
  /** Número desde el que sale. Sin él, el primero conectado. */
  id_app?: number | null
}

function conNumero(ruta: string, idApp?: number | null): string {
  return idApp ? `${ruta}?id_app=${idApp}` : ruta
}

export async function leerEnvios(): Promise<ResumenEnvio[]> {
  const datos = await solicitar(RUTA_ENVIOS, { method: 'GET', conToken: true })
  return (datos.data as ResumenEnvio[] | undefined) ?? []
}

export async function leerEnvio(id: number): Promise<DetalleEnvio> {
  const datos = await solicitar(`${RUTA_ENVIOS}/${id}`, { method: 'GET', conToken: true })
  return datos.data as DetalleEnvio
}

export async function leerAudienciaEnvio(filtros: FiltrosClientes, modo?: ModoEnvio, idApp?: number | null): Promise<AudienciaEnvio> {
  const datos = await solicitar(`${RUTA_ENVIOS}/audiencia`, {
    method: 'POST',
    cuerpo: { filtros, ...(modo ? { modo } : {}), ...(idApp ? { id_app: idApp } : {}) },
    conToken: true,
  })
  return datos.data as AudienciaEnvio
}

export async function leerPlantillasEnvio(idApp?: number | null): Promise<PlantillaWhatsapp[]> {
  const datos = await solicitar(conNumero(`${RUTA_ENVIOS}/plantillas`, idApp), { method: 'GET', conToken: true })
  return (datos.data as PlantillaWhatsapp[] | undefined) ?? []
}

export async function crearEnvio(envio: DatosEnvio): Promise<DetalleEnvio> {
  const datos = await solicitar(RUTA_ENVIOS, { method: 'POST', cuerpo: envio, conToken: true })
  return datos.data as DetalleEnvio
}

export async function cancelarEnvio(id: number): Promise<DetalleEnvio> {
  const datos = await solicitar(`${RUTA_ENVIOS}/${id}/cancelar`, { method: 'PUT', conToken: true })
  return datos.data as DetalleEnvio
}

const RUTA_RECORDATORIOS = '/v1/recordatorios'

export type EstadoRecordatorio = 'programado' | 'enviando' | 'terminado' | 'cancelado' | 'fallido'

export type RecurrenciaRecordatorio = 'una_vez' | 'diario' | 'semanal'

export type ResumenRecordatorio = {
  id: number
  nombre: string
  modo: ModoEnvio
  mensaje: string | null
  plantilla: PlantillaEnvio | null
  filtros: FiltrosClientes
  programado_at: string
  recurrencia?: RecurrenciaRecordatorio
  estado: EstadoRecordatorio
  total: number
  id_envio: number | null
  id_cita?: number | null
  contexto?: Record<string, string> | null
  detalle: string | null
  creador: string | null
  creado: string | null
  terminado: string | null
}

export type DatosRecordatorio = DatosEnvio & {
  programado_at: string
  recurrencia?: RecurrenciaRecordatorio
  id_cita?: number | null
  contexto?: Record<string, string> | null
}

const RUTA_CITAS = '/v1/citas'

export type EstadoCita = 'programada' | 'confirmada' | 'cancelada' | 'cumplida' | 'no_asistio'

export type ResumenCita = {
  id: number
  id_cliente: number
  id_conversacion: number | null
  titulo: string
  notas: string | null
  inicio_at: string
  fin_at: string | null
  estado: EstadoCita
  id_recordatorio: number | null
  cliente_nombre: string | null
  cliente_telefono: string | null
  creador: string | null
  creado: string | null
  /** Si la cita se guardó pero el aviso de WhatsApp no. */
  aviso_error?: string
}

export type DatosCita = {
  id_cliente?: number
  id_conversacion?: number | null
  titulo: string
  notas?: string
  inicio_at: string
  fin_at?: string | null
  avisar_antes_minutos?: number
  aviso_modo?: ModoEnvio
  aviso_mensaje?: string
  aviso_plantilla?: PlantillaEnvio | null
}

/** Con la conversación, salen las plantillas del número de ese chat. */
export async function leerPlantillasCita(idConversacion?: number | null): Promise<PlantillaWhatsapp[]> {
  const ruta = idConversacion ? `${RUTA_CITAS}/plantillas?id_conversacion=${idConversacion}` : `${RUTA_CITAS}/plantillas`
  const datos = await solicitar(ruta, { method: 'GET', conToken: true })
  return (datos.data as PlantillaWhatsapp[] | undefined) ?? []
}

export async function leerCitas(filtros: {
  id_cliente?: number
  id_conversacion?: number
  desde?: string
  hasta?: string
} = {}): Promise<ResumenCita[]> {
  const parametros = new URLSearchParams()
  if (filtros.id_cliente) parametros.set('id_cliente', String(filtros.id_cliente))
  if (filtros.id_conversacion) parametros.set('id_conversacion', String(filtros.id_conversacion))
  if (filtros.desde) parametros.set('desde', filtros.desde)
  if (filtros.hasta) parametros.set('hasta', filtros.hasta)
  const cola = parametros.toString()
  const datos = await solicitar(`${RUTA_CITAS}${cola ? `?${cola}` : ''}`, { method: 'GET', conToken: true })
  return (datos.data as ResumenCita[] | undefined) ?? []
}

export async function crearCita(datos: DatosCita): Promise<ResumenCita> {
  const respuesta = await solicitar(RUTA_CITAS, { method: 'POST', cuerpo: datos, conToken: true })
  return respuesta.data as ResumenCita
}

export async function cancelarCita(id: number): Promise<ResumenCita> {
  const datos = await solicitar(`${RUTA_CITAS}/${id}/cancelar`, { method: 'PUT', conToken: true })
  return datos.data as ResumenCita
}

export async function actualizarCita(
  id: number,
  cambios: Partial<Pick<DatosCita, 'titulo' | 'notas' | 'inicio_at' | 'fin_at'> & { estado: EstadoCita }>,
): Promise<ResumenCita> {
  const datos = await solicitar(`${RUTA_CITAS}/${id}`, { method: 'PUT', cuerpo: cambios, conToken: true })
  return datos.data as ResumenCita
}

export async function leerRecordatorios(): Promise<ResumenRecordatorio[]> {
  const datos = await solicitar(RUTA_RECORDATORIOS, { method: 'GET', conToken: true })
  return (datos.data as ResumenRecordatorio[] | undefined) ?? []
}

export async function leerRecordatorio(id: number): Promise<ResumenRecordatorio> {
  const datos = await solicitar(`${RUTA_RECORDATORIOS}/${id}`, { method: 'GET', conToken: true })
  return datos.data as ResumenRecordatorio
}

export async function leerAudienciaRecordatorio(filtros: FiltrosClientes, modo?: ModoEnvio, idApp?: number | null): Promise<AudienciaEnvio> {
  const datos = await solicitar(`${RUTA_RECORDATORIOS}/audiencia`, {
    method: 'POST',
    cuerpo: { filtros, ...(modo ? { modo } : {}), ...(idApp ? { id_app: idApp } : {}) },
    conToken: true,
  })
  return datos.data as AudienciaEnvio
}

export async function leerPlantillasRecordatorio(idApp?: number | null): Promise<PlantillaWhatsapp[]> {
  const datos = await solicitar(conNumero(`${RUTA_RECORDATORIOS}/plantillas`, idApp), { method: 'GET', conToken: true })
  return (datos.data as PlantillaWhatsapp[] | undefined) ?? []
}

export async function crearRecordatorio(datos: DatosRecordatorio): Promise<ResumenRecordatorio> {
  const respuesta = await solicitar(RUTA_RECORDATORIOS, { method: 'POST', cuerpo: datos, conToken: true })
  return respuesta.data as ResumenRecordatorio
}

export async function cancelarRecordatorio(id: number): Promise<ResumenRecordatorio> {
  const datos = await solicitar(`${RUTA_RECORDATORIOS}/${id}/cancelar`, { method: 'PUT', conToken: true })
  return datos.data as ResumenRecordatorio
}

export async function reintentarRecordatorio(id: number): Promise<ResumenRecordatorio> {
  const datos = await solicitar(`${RUTA_RECORDATORIOS}/${id}/reintentar`, { method: 'PUT', conToken: true })
  return datos.data as ResumenRecordatorio
}

type Opciones = {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  cuerpo?: object
  formulario?: FormData
  conToken?: boolean
}

async function solicitar(ruta: string, { method, cuerpo, formulario, conToken = false }: Opciones): Promise<Respuesta> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (cuerpo) {
    headers['Content-Type'] = 'application/json'
  }
  const token = conToken ? leerSesion()?.token : undefined
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const respuesta = await fetch(`${BASE}${ruta}`, {
    method,
    headers,
    body: formulario ?? (cuerpo ? JSON.stringify(cuerpo) : undefined),
  })

  const datos = (await respuesta.json().catch(() => null)) as Respuesta | null
  if (conToken && respuesta.status === 401) {
    const texto = mensajeError(datos).toLowerCase()
    if (texto.includes('suspendid') || texto.includes('cancelad')) {
      expulsarPorCuentaSuspendida()
    } else if (texto.includes('pausad')) {
      expulsarPorEmpresaPausada()
    } else {
      expulsarPorTokenVencido()
    }
  }
  if (conToken && respuesta.status === 402) {
    marcarCuentaSuspendida((datos as unknown as { estado?: string } | null)?.estado === 'cancelada' ? 'cancelada' : 'suspendida')
  }
  if (!respuesta.ok || datos?.success === false) {
    throw new ErrorSolicitud(mensajeError(datos) || 'No se pudo completar la solicitud.', datos?.error_meta)
  }
  return datos ?? {}
}

function mensajeError(datos: Respuesta | null): string {
  if (!datos) {
    return ''
  }
  if (typeof datos.messages === 'string') {
    return datos.messages
  }
  if (typeof datos.data === 'string' && datos.data.trim() !== '') {
    return datos.data
  }
  return datos.messages?.error || datos.message || datos.error || ''
}
