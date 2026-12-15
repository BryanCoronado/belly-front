import type { ReactNode } from 'react'
import { BookOpen, Check, ChevronDown, PackageSearch, Plus, X, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CampoIa, FormatoCampoIa, HerramientasIa, PlantillaIa, TipoCampoIa } from '@/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { Interruptor } from '../automatizacion/controles'

const MAX_CAMPOS = 8

export type ModoCatalogo = 'no' | 'leer' | 'buscar'

const MODOS: { id: ModoCatalogo; titulo: string; ayuda: string; icono: typeof BookOpen }[] = [
  { id: 'no', titulo: 'No lo usa', ayuda: 'Responde solo con sus indicaciones y con «Lo que sabe».', icono: XCircle },
  { id: 'leer', titulo: 'Lo conoce', ayuda: 'Sabe tus productos y precios. Sirve si tienes pocos productos.', icono: BookOpen },
  {
    id: 'buscar',
    titulo: 'Vende con él',
    ayuda: 'Busca cada producto con precio y stock al momento, envía fotos y deja el pedido listo al pasar el chat.',
    icono: PackageSearch,
  },
]

const TIPOS: Record<TipoCampoIa, string> = {
  identificador: 'Buscarlo en mi Base de referencias',
  dato: 'Compararlo con «Aplica a»',
}

const FORMATOS: Record<FormatoCampoIa, string> = {
  texto: 'Texto',
  numero: 'Número',
}

const CLASE_SELECT =
  'h-9 w-full rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

type Props = {
  valor: HerramientasIa
  modo: ModoCatalogo
  plantillas: Record<string, PlantillaIa>
  alCambiar: (valor: HerramientasIa) => void
  alCambiarModo: (modo: ModoCatalogo) => void
  alVerBase?: () => void
}

const firma = (campos: CampoIa[]) =>
  campos
    .map((c) => c.clave)
    .sort()
    .join(',')

/** Cómo usa el asistente el catálogo de Productos y, si vende con él, qué reglas sigue. */
export function Herramientas({ valor, modo, plantillas, alCambiar, alCambiarModo, alVerBase }: Props) {
  const poner = (parcial: Partial<HerramientasIa>) => alCambiar({ ...valor, ...parcial })
  const ponerCampo = (i: number, parcial: Partial<CampoIa>) => poner({ campos: valor.campos.map((c, j) => (j === i ? { ...c, ...parcial } : c)) })
  const identificadores = valor.campos.filter((c) => c.tipo === 'identificador')
  const hayFiltros = valor.campos.some((c) => c.tipo === 'dato' || c.prefijo !== null)
  const enUso = Object.entries(plantillas).find(([, p]) => firma(p.config.campos) === firma(valor.campos) && p.config.venta_mayor === valor.venta_mayor)?.[0]

  return (
    <div className="space-y-5">
      <Bloque titulo="¿Cómo usa tus Productos?">
        <div className="grid gap-3 md:grid-cols-3">
          {MODOS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => alCambiarModo(item.id)}
              className={cn(
                'flex gap-3 rounded-xl border p-3 text-left transition-colors',
                modo === item.id ? 'border-primary bg-primary/6 ring-1 ring-primary/30' : 'hover:bg-zinc-50',
              )}
            >
              <item.icono className={cn('mt-0.5 size-5 shrink-0', modo === item.id ? 'text-primary' : 'text-muted-foreground')} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{item.titulo}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{item.ayuda}</span>
              </span>
            </button>
          ))}
        </div>
      </Bloque>

      {modo === 'buscar' ? (
        <>
          <Bloque titulo="Tu negocio se parece a…" descripcion="Carga reglas listas. Después puedes cambiar lo que quieras.">
            <div className="grid gap-3 md:grid-cols-3">
              {Object.entries(plantillas).map(([clave, plantilla]) => {
                const activa = clave === enUso
                return (
                  <button
                    key={clave}
                    type="button"
                    onClick={() => alCambiar(plantilla.config)}
                    className={cn(
                      'relative rounded-xl border p-3 text-left transition-colors',
                      activa ? 'border-primary bg-primary/6 ring-1 ring-primary/30' : 'hover:bg-zinc-50',
                    )}
                  >
                    {activa ? (
                      <span className="absolute top-2.5 right-2.5 inline-flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3" />
                      </span>
                    ) : null}
                    <span className="block pr-7 text-sm font-semibold">{plantilla.nombre}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{plantilla.descripcion}</span>
                  </button>
                )
              })}
            </div>
          </Bloque>

          <div className="grid gap-5 xl:grid-cols-2">
            <Bloque titulo="Reglas">
              <div className="divide-y">
                <Fila>
                  <Interruptor
                    etiqueta="Enviar la foto del producto"
                    ayuda="La foto principal que cargaste en Productos."
                    valor={valor.enviar_fotos}
                    alCambiar={(enviar_fotos) => poner({ enviar_fotos })}
                  />
                </Fila>
                <Fila>
                  <Interruptor
                    etiqueta="Decir cuántas unidades hay"
                    ayuda="Apagado solo dice «sí hay disponible»."
                    valor={valor.stock_visible}
                    alCambiar={(stock_visible) => poner({ stock_visible })}
                  />
                </Fila>
                <Fila>
                  <Interruptor
                    etiqueta="Cotizar por mayor"
                    ayuda="Cuando el cliente pide una cantidad, con los precios por mayor de cada producto."
                    valor={valor.venta_mayor}
                    alCambiar={(venta_mayor) => poner({ venta_mayor })}
                  />
                </Fila>
                {valor.campos.length ? (
                  <Fila>
                    <Interruptor
                      etiqueta="Leer fotos que envía el cliente"
                      ayuda="Para sacar el dato de una foto (por ejemplo un documento). Si no se ve claro, lo pide escrito."
                      valor={valor.leer_fotos}
                      alCambiar={(leer_fotos) => poner({ leer_fotos })}
                    />
                  </Fila>
                ) : null}
                {identificadores.length ? (
                  <Fila>
                    <Interruptor
                      etiqueta="Anotar lo que no encuentra"
                      ayuda="Guarda el dato y el WhatsApp del cliente para que tu equipo lo registre."
                      valor={valor.registrar_faltantes}
                      alCambiar={(registrar_faltantes) => poner({ registrar_faltantes })}
                    />
                    {valor.registrar_faltantes ? (
                      <Input
                        value={valor.nombre_faltantes}
                        maxLength={60}
                        onChange={(e) => poner({ nombre_faltantes: e.target.value })}
                        className="mt-2 h-9"
                        aria-label="Nombre de la lista"
                        placeholder="Pendientes por registrar"
                      />
                    ) : null}
                  </Fila>
                ) : null}
              </div>
            </Bloque>

            <Bloque titulo="Antes de usarlo">
              <ol className="grid gap-2 text-sm">
                <Paso numero={1} titulo="Carga tus productos">
                  Con precio, stock y foto{hayFiltros ? ', y «Aplica a» para saber a quién le sirve' : ''}. Puedes importarlos desde Excel.{' '}
                  <Link to="/productos" className="font-medium text-foreground underline">
                    Ir a Productos
                  </Link>
                </Paso>
                {identificadores.length ? (
                  <Paso numero={2} titulo="Sube tu Base de referencias">
                    El Excel con {identificadores.map((c) => c.etiqueta).join(' / ')} y sus datos.{' '}
                    {alVerBase ? (
                      <button type="button" onClick={alVerBase} className="font-medium text-foreground underline">
                        Abrir
                      </button>
                    ) : null}
                  </Paso>
                ) : null}
                <Paso numero={identificadores.length ? 3 : 2} titulo="Guarda y pruébalo">
                  En la pestaña «Probar», como si fueras un cliente.
                </Paso>
              </ol>
            </Bloque>
          </div>

          <details className="group rounded-xl border" open={valor.campos.length > 0}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
              <span>
                <span className="block text-sm font-semibold">Pedir un dato al cliente antes de ofrecer (opcional)</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Si lo que ofreces depende de un dato del cliente (talla, código, medida), pídelo aquí. Si no pones ninguno, busca por lo que el cliente escriba.
                </span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-3 border-t p-4">
              {valor.campos.length ? (
                <div className="overflow-x-auto">
                  <div className="min-w-[36rem] space-y-1.5">
                    <div className="grid grid-cols-[1fr_13rem_9rem_5.5rem_2.25rem] gap-2 px-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                      <span>Dato</span>
                      <span>Qué hace con él</span>
                      <span>Formato</span>
                      <span title="Si en tu base no está completo, compara solo los primeros caracteres.">Primeros</span>
                      <span />
                    </div>
                    {valor.campos.map((campo, i) => (
                      <div key={`${campo.clave}-${i}`} className="grid grid-cols-[1fr_13rem_9rem_5.5rem_2.25rem] items-center gap-2 rounded-lg bg-zinc-50 p-1.5">
                        <Input
                          value={campo.etiqueta}
                          maxLength={40}
                          placeholder="Ej.: Talla"
                          onChange={(e) => ponerCampo(i, { etiqueta: e.target.value })}
                          className="h-9 bg-white"
                          aria-label="Nombre del dato"
                        />
                        <select value={campo.tipo} onChange={(e) => ponerCampo(i, { tipo: e.target.value as TipoCampoIa })} className={CLASE_SELECT} aria-label="Qué hace con él">
                          {(Object.keys(TIPOS) as TipoCampoIa[]).map((t) => (
                            <option key={t} value={t}>
                              {TIPOS[t]}
                            </option>
                          ))}
                        </select>
                        <select value={campo.formato === 'texto' || campo.formato === 'numero' ? campo.formato : 'texto'} onChange={(e) => ponerCampo(i, { formato: e.target.value as FormatoCampoIa })} className={CLASE_SELECT} aria-label="Formato">
                          {(Object.keys(FORMATOS) as FormatoCampoIa[]).map((f) => (
                            <option key={f} value={f}>
                              {FORMATOS[f]}
                            </option>
                          ))}
                        </select>
                        <Input
                          type="number"
                          min={3}
                          max={30}
                          value={campo.prefijo ?? ''}
                          disabled={campo.tipo !== 'identificador'}
                          placeholder="—"
                          title="Si en tu base no está completo, compara solo los primeros caracteres."
                          onChange={(e) => ponerCampo(i, { prefijo: e.target.value ? Number(e.target.value) : null })}
                          className="h-9 bg-white"
                          aria-label="Comparar solo los primeros caracteres"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => poner({ campos: valor.campos.filter((_, j) => j !== i) })}
                          aria-label="Quitar"
                          className="text-muted-foreground"
                        >
                          <X />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              <p className="text-xs text-muted-foreground">
                «Compararlo con Aplica a» usa lo que pusiste en «Aplica a» de cada producto. «Buscarlo en mi Base de referencias» sirve cuando el cliente da un código
                y tú tienes un Excel que lo relaciona con sus datos.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit"
                disabled={valor.campos.length >= MAX_CAMPOS}
                onClick={() => poner({ campos: [...valor.campos, { clave: '', etiqueta: '', tipo: 'dato', formato: 'texto', prefijo: null }] })}
              >
                <Plus />
                Agregar dato
              </Button>
            </div>
          </details>
        </>
      ) : null}
    </div>
  )
}

function Bloque({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold">{titulo}</h3>
        {descripcion ? <p className="mt-0.5 text-xs text-muted-foreground">{descripcion}</p> : null}
      </div>
      {children}
    </section>
  )
}

function Fila({ children }: { children: ReactNode }) {
  return <div className="py-3 first:pt-0 last:pb-0">{children}</div>
}

function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <li className="flex gap-3 rounded-lg bg-zinc-50 p-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">{numero}</span>
      <span className="text-muted-foreground">
        <span className="block font-medium text-foreground">{titulo}</span>
        {children}
      </span>
    </li>
  )
}
