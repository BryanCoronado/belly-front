import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileText, MessageSquareText, UserRound, Users } from 'lucide-react'
import { leerClientesCrm, type AudienciaEnvio, type ClienteCrm, type EtiquetaCliente, type FiltrosClientes, type ModoEnvio, type PlantillaWhatsapp } from '@/api'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { CLASE_SELECT } from '../clientes/crm'
import { EJEMPLO_CLIENTE, VARIABLES_MENSAJE, personalizarVista, rellenarNumeros } from './variables'

export type AlcanceDifusion = 'segmento' | 'individual'

export function etiquetasDe(filtros: FiltrosClientes): number[] {
  if (Array.isArray(filtros.id_etiqueta)) return filtros.id_etiqueta
  if (typeof filtros.id_etiqueta === 'number' && filtros.id_etiqueta > 0) return [filtros.id_etiqueta]
  return []
}

export function idsClienteDe(filtros: FiltrosClientes): number[] {
  if (Array.isArray(filtros.id_cliente)) return filtros.id_cliente.filter((id) => id > 0)
  if (typeof filtros.id_cliente === 'number' && filtros.id_cliente > 0) return [filtros.id_cliente]
  return []
}

export function hayDestinatariosElegidos(filtros: FiltrosClientes): boolean {
  return (
    etiquetasDe(filtros).length > 0 ||
    idsClienteDe(filtros).length > 0 ||
    filtros.id_etapa != null ||
    filtros.id_tipo != null ||
    Boolean(filtros.ventana) ||
    Boolean(filtros.q?.trim()) ||
    (filtros.id_asesor != null && filtros.id_asesor > 0)
  )
}

export function SelectorAlcance({
  alcance,
  alElegir,
}: {
  alcance: AlcanceDifusion
  alElegir: (a: AlcanceDifusion) => void
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => alElegir('segmento')}
        className={cn(
          'flex gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
          alcance === 'segmento' ? 'border-[#008069] bg-[#e7f8f2]' : 'border-[#e9edef] hover:border-[#d1d7db]',
        )}
      >
        <Users className="mt-0.5 size-5 shrink-0 text-[#008069]" />
        <span>
          <span className="block text-sm font-semibold text-[#111b21]">Grupo / masivo</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-[#667781]">Por etiquetas, etapa o tipo (varios clientes).</span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => alElegir('individual')}
        className={cn(
          'flex gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
          alcance === 'individual' ? 'border-[#008069] bg-[#e7f8f2]' : 'border-[#e9edef] hover:border-[#d1d7db]',
        )}
      >
        <UserRound className="mt-0.5 size-5 shrink-0 text-[#008069]" />
        <span>
          <span className="block text-sm font-semibold text-[#111b21]">Un cliente</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-[#667781]">Buscas a alguien y le programas solo a él.</span>
        </span>
      </button>
    </div>
  )
}

export function BuscadorCliente({
  elegidos,
  alCambiar,
}: {
  elegidos: number[]
  alCambiar: (ids: number[], nombres: Record<number, string>) => void
}) {
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [nombres, setNombres] = useState<Record<number, string>>({})

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q.trim()), 280)
    return () => window.clearTimeout(t)
  }, [q])

  const busqueda = useQuery({
    queryKey: ['difusion', 'buscar-cliente', debounced],
    queryFn: () => leerClientesCrm({ q: debounced }, 1, 12),
    enabled: debounced.length >= 2,
  })

  function toggle(cliente: ClienteCrm) {
    const set = new Set(elegidos)
    const mapa = { ...nombres }
    if (set.has(cliente.id)) {
      set.delete(cliente.id)
      delete mapa[cliente.id]
    } else {
      set.add(cliente.id)
      mapa[cliente.id] = cliente.nombre || cliente.telefono || `Cliente #${cliente.id}`
    }
    setNombres(mapa)
    alCambiar([...set], mapa)
  }

  return (
    <div className="space-y-3">
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Busca por nombre o teléfono…"
        className="h-10 rounded-lg"
      />
      {elegidos.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {elegidos.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                const set = elegidos.filter((x) => x !== id)
                const mapa = { ...nombres }
                delete mapa[id]
                setNombres(mapa)
                alCambiar(set, mapa)
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#111b21] bg-[#111b21] px-2.5 py-1 text-xs text-white"
            >
              {nombres[id] ?? `#${id}`}
              <span aria-hidden>×</span>
            </button>
          ))}
        </div>
      ) : null}
      {debounced.length < 2 ? (
        <p className="text-xs text-[#8696a0]">Escribe al menos 2 letras para buscar.</p>
      ) : busqueda.isFetching ? (
        <Skeleton className="h-20 w-full rounded-xl" />
      ) : (busqueda.data?.filas.length ?? 0) === 0 ? (
        <p className="text-xs text-[#8696a0]">Sin resultados.</p>
      ) : (
        <ul className="max-h-52 divide-y divide-[#e9edef] overflow-y-auto rounded-xl border border-[#e9edef]">
          {busqueda.data?.filas.map((c) => {
            const activo = elegidos.includes(c.id)
            const nombre = c.nombre || 'Sin nombre'
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => toggle(c)}
                  className={cn(
                    'flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors',
                    activo ? 'bg-[#e7f8f2]' : 'hover:bg-[#f0f2f5]',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate font-medium text-[#111b21]">{nombre}</span>
                  <span className="shrink-0 text-xs text-[#8696a0]">{c.telefono ? `+${c.telefono}` : ''}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function PasoRail({
  pasos,
  actual,
  alIr,
}: {
  pasos: { id: string; etiqueta: string }[]
  actual: string
  alIr: (id: string) => void
}) {
  const indice = pasos.findIndex((p) => p.id === actual)
  return (
    <nav aria-label="Pasos" className="flex flex-wrap items-baseline gap-x-1 gap-y-2 border-b border-[#e9edef] pb-4">
      {pasos.map((paso, i) => {
        const activo = paso.id === actual
        const hecho = i < indice
        return (
          <button
            key={paso.id}
            type="button"
            onClick={() => (hecho || activo ? alIr(paso.id) : undefined)}
            disabled={!hecho && !activo}
            className={cn(
              'group inline-flex items-baseline gap-2 pr-3 text-left transition-colors',
              activo ? 'text-[#111b21]' : hecho ? 'text-[#008069] hover:text-[#111b21]' : 'text-[#8696a0]',
            )}
          >
            <span
              className={cn(
                'font-display text-3xl leading-none tracking-tight tabular-nums sm:text-4xl',
                activo ? 'text-[#008069]' : '',
              )}
            >
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className={cn('pb-1 text-sm font-medium', activo && 'underline decoration-[#008069] decoration-2 underline-offset-8')}>
              {paso.etiqueta}
            </span>
            {i < pasos.length - 1 ? <span className="ml-2 hidden text-[#d1d7db] sm:inline">/</span> : null}
          </button>
        )
      })}
    </nav>
  )
}

export function Pregunta({ children, ayuda }: { children: ReactNode; ayuda?: string }) {
  return (
    <div className="space-y-2">
      <h2 className="font-display text-[1.75rem] leading-[1.15] font-medium tracking-[-0.02em] text-[#111b21] sm:text-[2.1rem]">{children}</h2>
      {ayuda ? <p className="max-w-xl text-[0.95rem] leading-relaxed text-[#667781]">{ayuda}</p> : null}
    </div>
  )
}

export function SelectorEtiquetas({
  etiquetas,
  elegidas,
  alCambiar,
}: {
  etiquetas: EtiquetaCliente[]
  elegidas: number[]
  alCambiar: (ids: number[]) => void
}) {
  if (etiquetas.length === 0) {
    return <p className="text-sm text-[#667781]">Todavía no tienes etiquetas. Créalas en Clientes → Ajustes y vuelve.</p>
  }

  return (
    <div className="flex flex-wrap gap-2">
      {etiquetas.map((etiqueta) => {
        const activa = elegidas.includes(etiqueta.id)
        return (
          <button
            key={etiqueta.id}
            type="button"
            onClick={() => {
              const set = new Set(elegidas)
              if (set.has(etiqueta.id)) set.delete(etiqueta.id)
              else set.add(etiqueta.id)
              alCambiar([...set])
            }}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors',
              activa
                ? 'border-[#111b21] bg-[#111b21] text-white'
                : 'border-[#d1d7db] bg-white text-[#111b21] hover:border-[#111b21]/40',
            )}
          >
            <span className="size-2.5 rounded-full" style={{ backgroundColor: etiqueta.color || '#8696a0' }} />
            {etiqueta.nombre}
            {typeof etiqueta.total_clientes === 'number' ? (
              <span className={cn('tabular-nums', activa ? 'text-white/70' : 'text-[#8696a0]')}>{etiqueta.total_clientes}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function FiltrosExtra({
  filtros,
  alCambiar,
  etapas,
  tipos,
}: {
  filtros: FiltrosClientes
  alCambiar: (f: FiltrosClientes) => void
  etapas: { id: number; nombre: string }[]
  tipos: { id: number; nombre: string }[]
}) {
  const numero = (valor: string) => (valor === '' ? null : Number(valor))
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="grid gap-1.5 text-xs font-medium text-[#667781]">
        Etapa
        <select
          className={CLASE_SELECT}
          value={filtros.id_etapa ?? ''}
          onChange={(e) => alCambiar({ ...filtros, id_etapa: numero(e.target.value) })}
        >
          <option value="">Cualquiera</option>
          {etapas.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-xs font-medium text-[#667781]">
        Tipo
        <select
          className={CLASE_SELECT}
          value={filtros.id_tipo ?? ''}
          onChange={(e) => alCambiar({ ...filtros, id_tipo: numero(e.target.value) })}
        >
          <option value="">Cualquiera</option>
          {tipos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
          <option value="0">Sin tipo</option>
        </select>
      </label>
      <label className="grid gap-1.5 text-xs font-medium text-[#667781]">
        Actividad
        <select
          className={CLASE_SELECT}
          value={filtros.ventana ?? ''}
          onChange={(e) => alCambiar({ ...filtros, ventana: e.target.value as FiltrosClientes['ventana'] })}
        >
          <option value="">Cualquiera</option>
          <option value="abierta">Escribió en 24 h</option>
          <option value="cerrada">Hace más de 24 h</option>
        </select>
      </label>
    </div>
  )
}

export function ModoMensaje({ modo, alElegir }: { modo: ModoEnvio; alElegir: (m: ModoEnvio) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => alElegir('plantilla')}
        className={cn(
          'flex gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
          modo === 'plantilla' ? 'border-[#008069] bg-[#e7f8f2]' : 'border-[#e9edef] hover:border-[#d1d7db]',
        )}
      >
        <FileText className="mt-0.5 size-5 shrink-0 text-[#008069]" />
        <span>
          <span className="block text-sm font-semibold text-[#111b21]">Plantilla Meta</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-[#667781]">Llega aunque no te hayan escrito. Lo habitual para retomar.</span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => alElegir('texto')}
        className={cn(
          'flex gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
          modo === 'texto' ? 'border-[#008069] bg-[#e7f8f2]' : 'border-[#e9edef] hover:border-[#d1d7db]',
        )}
      >
        <MessageSquareText className="mt-0.5 size-5 shrink-0 text-[#008069]" />
        <span>
          <span className="block text-sm font-semibold text-[#111b21]">Texto libre</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-[#667781]">Solo si te escribieron en las últimas 24 horas.</span>
        </span>
      </button>
    </div>
  )
}

export function EditorTexto({
  mensaje,
  alCambiar,
  areaRef,
}: {
  mensaje: string
  alCambiar: (v: string) => void
  areaRef: RefObject<HTMLTextAreaElement | null>
}) {
  function insertar(token: string) {
    const area = areaRef.current
    const inicio = area?.selectionStart ?? mensaje.length
    const fin = area?.selectionEnd ?? mensaje.length
    alCambiar(mensaje.slice(0, inicio) + token + mensaje.slice(fin))
    requestAnimationFrame(() => {
      area?.focus()
      area?.setSelectionRange(inicio + token.length, inicio + token.length)
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {VARIABLES_MENSAJE.map((v) => (
          <button
            key={v.token}
            type="button"
            onClick={() => insertar(v.token)}
            className="rounded-lg border border-[#d1d7db] bg-[#f0f2f5] px-2.5 py-1 text-xs font-medium text-[#111b21] hover:border-[#008069] hover:bg-white"
            title={`${v.token} → ${v.ejemplo}`}
          >
            {v.etiqueta}
          </button>
        ))}
      </div>
      <textarea
        ref={areaRef}
        value={mensaje}
        onChange={(e) => alCambiar(e.target.value)}
        rows={8}
        maxLength={4000}
        className="min-h-44 w-full rounded-xl border border-[#d1d7db] bg-white px-3 py-3 text-[15px] leading-relaxed text-[#111b21] outline-none focus:border-[#008069]"
        placeholder="Hola {{nombre}}, te escribimos porque…"
      />
    </div>
  )
}

export function EditorPlantilla({
  plantillas,
  cargando,
  idPlantilla,
  alElegir,
  valores,
  alCambiarValores,
  variablesEncabezado,
}: {
  plantillas: PlantillaWhatsapp[] | undefined
  cargando: boolean
  idPlantilla: string
  alElegir: (id: string) => void
  valores: string[]
  alCambiarValores: (v: string[]) => void
  variablesEncabezado: number
}) {
  function insertarEn(indice: number, token: string) {
    const copia = [...valores]
    copia[indice] = token
    alCambiarValores(copia)
  }

  return (
    <div className="space-y-4">
      {cargando ? (
        <Skeleton className="h-10 w-full" />
      ) : (
        <select className={CLASE_SELECT} value={idPlantilla} onChange={(e) => alElegir(e.target.value)}>
          <option value="">Elige una plantilla aprobada…</option>
          {plantillas?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.language})
            </option>
          ))}
        </select>
      )}
      {valores.length > 0 ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {VARIABLES_MENSAJE.map((v) => (
              <button
                key={v.token}
                type="button"
                onClick={() => {
                  const vacio = valores.findIndex((x) => x.trim() === '')
                  insertarEn(vacio >= 0 ? vacio : 0, v.token)
                }}
                className="rounded-lg border border-[#d1d7db] bg-[#f0f2f5] px-2.5 py-1 text-xs font-medium hover:border-[#008069] hover:bg-white"
              >
                {v.etiqueta}
              </button>
            ))}
          </div>
          {valores.map((valor, indice) => (
            <div key={indice} className="grid gap-1.5">
              <Label className="text-xs text-[#667781]">
                {indice < variablesEncabezado ? `Título · variable ${indice + 1}` : `Cuerpo · {{${indice - variablesEncabezado + 1}}}`}
              </Label>
              <Input
                value={valor}
                maxLength={500}
                onChange={(e) => {
                  const copia = [...valores]
                  copia[indice] = e.target.value
                  alCambiarValores(copia)
                }}
                className="h-10 rounded-lg border-[#d1d7db]"
                placeholder="Texto o {{nombre}}"
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function PanelLateral({
  titulo,
  llega,
  cargando,
  datos,
  modo,
  mensaje,
  plantilla,
  encabezado,
  cuerpo,
  valores,
  desde,
  hijosExtra,
}: {
  titulo: string
  llega: number
  cargando: boolean
  datos: AudienciaEnvio | undefined
  modo: ModoEnvio
  mensaje: string
  plantilla: PlantillaWhatsapp | undefined
  encabezado: string
  cuerpo: string
  valores: string[]
  desde: number
  hijosExtra?: ReactNode
}) {
  const clientes = datos?.clientes ?? []
  const pie = plantilla?.components?.find((c) => c.type === 'FOOTER')?.text ?? ''
  const vacio = modo === 'texto' ? mensaje.trim() === '' : !plantilla

  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
      <div className="overflow-hidden rounded-xl border border-[#e9edef] bg-[#efeae2]">
        <div className="flex items-center justify-between border-b border-black/5 bg-[#f0f2f5] px-3 py-2">
          <p className="text-xs font-semibold tracking-wide text-[#667781] uppercase">{titulo}</p>
          <p className="text-xs tabular-nums text-[#667781]">ej. {EJEMPLO_CLIENTE.nombre}</p>
        </div>
        <div className="min-h-48 p-4">
          {vacio ? (
            <p className="py-10 text-center text-xs text-[#667781]">
              {modo === 'texto' ? 'Cuando escribas el mensaje, aparece aquí.' : 'Elige una plantilla para verla.'}
            </p>
          ) : (
            <div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-tr-md bg-[#d9fdd3] px-3 py-2 text-[13.5px] leading-snug text-[#111b21] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
              {modo === 'texto' ? (
                <p className="whitespace-pre-wrap">{personalizarVista(mensaje)}</p>
              ) : (
                <div className="space-y-1">
                  {encabezado ? <p className="font-semibold">{personalizarVista(rellenarNumeros(encabezado, valores))}</p> : null}
                  <p className="whitespace-pre-wrap">{personalizarVista(rellenarNumeros(cuerpo, valores, desde))}</p>
                  {pie ? <p className="text-[11px] opacity-70">{pie}</p> : null}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#e9edef] bg-white">
        <div className="flex items-end justify-between gap-2 border-b border-[#e9edef] px-3 py-2.5">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#667781] uppercase">Destinatarios</p>
            <p className="font-display text-2xl leading-none text-[#111b21] tabular-nums">
              {cargando ? '…' : llega}
            </p>
          </div>
          {datos ? (
            <p className="max-w-[10rem] text-right text-[11px] leading-snug text-[#8696a0]">
              {datos.en_ventana} en 24 h · {datos.bloqueados} bloqueados
            </p>
          ) : null}
        </div>
        {cargando ? (
          <div className="space-y-2 p-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : clientes.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-[#8696a0]">Nadie en esta lista todavía. Ajusta etiquetas o filtros.</p>
        ) : (
          <ul className="max-h-56 divide-y divide-[#e9edef] overflow-y-auto">
            {clientes.map((c) => (
              <li key={c.id} className="flex items-center gap-2.5 px-3 py-2">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#dfe5e7] text-[10px] font-semibold text-[#111b21]">
                  {iniciales(c.nombre)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-[#111b21]">{c.nombre}</span>
                <span className="shrink-0 text-[11px] text-[#8696a0]">{c.telefono ? `+${c.telefono}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
        {!cargando && llega > clientes.length ? (
          <p className="border-t border-[#e9edef] px-3 py-2 text-[11px] text-[#8696a0]">+{llega - clientes.length} más al enviar</p>
        ) : null}
      </div>

      {hijosExtra}
    </aside>
  )
}

export function BarraAcciones({
  atras,
  adelante,
  etiquetaAdelante,
  deshabilitado,
  cargando,
}: {
  atras?: { etiqueta: string; alClick: () => void }
  adelante: { etiqueta: string; alClick: () => void }
  etiquetaAdelante?: string
  deshabilitado?: boolean
  cargando?: boolean
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-between gap-3 border-t border-[#e9edef] bg-white/95 px-1 py-3 backdrop-blur sm:mx-0">
      {atras ? (
        <button type="button" onClick={atras.alClick} className="text-sm font-medium text-[#667781] hover:text-[#111b21]">
          ← {atras.etiqueta}
        </button>
      ) : (
        <span />
      )}
      <button
        type="button"
        disabled={deshabilitado || cargando}
        onClick={adelante.alClick}
        className="rounded-xl bg-[#008069] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#017561] disabled:opacity-40"
      >
        {cargando ? '…' : etiquetaAdelante ?? adelante.etiqueta}
      </button>
    </div>
  )
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[1][0]).toUpperCase()
}
