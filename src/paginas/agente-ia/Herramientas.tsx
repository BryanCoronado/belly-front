import type { ReactNode } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CampoIa, FormatoCampoIa, HerramientasIa, PlantillaIa, TipoCampoIa } from '@/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { Interruptor } from '../automatizacion/controles'
import { CLASE_AREA } from './claves'

const MAX_CAMPOS = 8

const TIPOS: Record<TipoCampoIa, string> = {
  identificador: 'Lo busca en tu base',
  dato: 'Filtra productos',
}

const FORMATOS: Record<FormatoCampoIa, string> = {
  texto: 'Texto',
  numero: 'Número',
  placa: 'Placa',
  vin: 'VIN (17 caracteres)',
}

const CLASE_SELECT =
  'h-9 w-full rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

type Props = {
  valor: HerramientasIa
  plantillas: Record<string, PlantillaIa>
  alCambiar: (valor: HerramientasIa) => void
  alVerBase?: () => void
}

const firma = (campos: CampoIa[]) =>
  campos
    .map((c) => c.clave)
    .sort()
    .join(',')

/** Qué hace el asistente además de conversar: identificar al cliente, buscar en el catálogo, enviar fotos y pasar el pedido. */
export function Herramientas({ valor, plantillas, alCambiar, alVerBase }: Props) {
  const poner = (parcial: Partial<HerramientasIa>) => alCambiar({ ...valor, ...parcial })
  const ponerCampo = (i: number, parcial: Partial<CampoIa>) => poner({ campos: valor.campos.map((c, j) => (j === i ? { ...c, ...parcial } : c)) })
  const hayIdentificador = valor.campos.some((c) => c.tipo === 'identificador')
  const hayFiltros = valor.campos.some((c) => c.tipo === 'dato' || c.prefijo !== null)
  const enUso = Object.entries(plantillas).find(([, p]) => firma(p.config.campos) === firma(valor.campos) && p.config.venta_mayor === valor.venta_mayor)?.[0]

  return (
    <div className="space-y-5">
      <div className={cn('rounded-xl border p-4', valor.activo && 'border-primary/30 bg-primary/4')}>
        <Interruptor
          etiqueta="Buscar en mi catálogo e identificar al cliente"
          ayuda="Busca cada producto en el momento con precio y disponibilidad reales, envía fotos y, al pasar el chat, deja el pedido listo para el vendedor."
          valor={valor.activo}
          alCambiar={(activo) => poner({ activo })}
        />
      </div>

      {valor.activo ? (
        <>
          <Bloque titulo="1. Elige una plantilla" descripcion="Carga una configuración lista. Después puedes ajustar lo de abajo a tu negocio.">
            <div className="grid gap-3 md:grid-cols-3">
              {Object.entries(plantillas).map(([clave, plantilla]) => {
                const activa = clave === enUso
                return (
                  <button
                    key={clave}
                    type="button"
                    onClick={() => alCambiar(plantilla.config)}
                    className={cn(
                      'relative rounded-xl border p-4 text-left transition-colors',
                      activa ? 'border-primary bg-primary/6 ring-1 ring-primary/30' : 'hover:bg-zinc-50',
                    )}
                  >
                    {activa ? (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                        <Check className="size-3" />
                        En uso
                      </span>
                    ) : null}
                    <span className="block pr-14 text-sm font-semibold">{plantilla.nombre}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{plantilla.descripcion}</span>
                  </button>
                )
              })}
            </div>
          </Bloque>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Bloque
              titulo="2. Datos que pide al cliente"
              descripcion="Con cualquiera de estos sabe qué le sirve. «Lo busca en tu base» (placa, VIN…) trae el resto desde la Base de referencias. «Filtra productos» (marca, modelo, año…) se compara con «Aplica a» de cada producto."
            >
              {valor.campos.length ? (
                <div className="overflow-x-auto">
                  <div className="min-w-[34rem] space-y-1.5">
                    <div className="grid grid-cols-[1fr_10rem_9rem_6rem_2.25rem] gap-2 px-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                      <span>Dato</span>
                      <span>Para qué sirve</span>
                      <span>Formato</span>
                      <span title="Si no está completo en tu base, compara solo los primeros caracteres.">Primeros</span>
                      <span />
                    </div>
                    {valor.campos.map((campo, i) => (
                      <div key={`${campo.clave}-${i}`} className="grid grid-cols-[1fr_10rem_9rem_6rem_2.25rem] items-center gap-2 rounded-lg bg-zinc-50 p-1.5">
                        <Input
                          value={campo.etiqueta}
                          maxLength={40}
                          placeholder="Ej.: Placa"
                          onChange={(e) => ponerCampo(i, { etiqueta: e.target.value })}
                          className="h-9 bg-white"
                          aria-label="Nombre del dato"
                        />
                        <select value={campo.tipo} onChange={(e) => ponerCampo(i, { tipo: e.target.value as TipoCampoIa })} className={CLASE_SELECT} aria-label="Para qué sirve">
                          {(Object.keys(TIPOS) as TipoCampoIa[]).map((t) => (
                            <option key={t} value={t}>
                              {TIPOS[t]}
                            </option>
                          ))}
                        </select>
                        <select value={campo.formato} onChange={(e) => ponerCampo(i, { formato: e.target.value as FormatoCampoIa })} className={CLASE_SELECT} aria-label="Formato">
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
                          title="Si no está completo en tu base, compara solo los primeros caracteres (el VIN comparte los primeros 10 entre vehículos del mismo modelo)."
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
              ) : (
                <p className="rounded-lg bg-zinc-50 p-3 text-xs text-muted-foreground">Sin datos: busca solo por lo que el cliente escriba (sirve para tiendas y servicios).</p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 w-fit"
                disabled={valor.campos.length >= MAX_CAMPOS}
                onClick={() => poner({ campos: [...valor.campos, { clave: '', etiqueta: '', tipo: 'dato', formato: 'texto', prefijo: null }] })}
              >
                <Plus />
                Agregar dato
              </Button>
            </Bloque>

            <Bloque titulo="3. Qué puede hacer">
              <div className="divide-y">
                {valor.campos.length ? (
                  <Fila>
                    <Interruptor
                      etiqueta="Leer fotos que envía el cliente"
                      ayuda="Por ejemplo la tarjeta de propiedad. Si no se ve claro, le pide que lo escriba; nunca lo inventa."
                      valor={valor.leer_fotos}
                      alCambiar={(leer_fotos) => poner({ leer_fotos })}
                    />
                  </Fila>
                ) : null}
                <Fila>
                  <Interruptor
                    etiqueta="Enviar la foto del producto"
                    ayuda="Usa la foto principal que cargaste en Productos."
                    valor={valor.enviar_fotos}
                    alCambiar={(enviar_fotos) => poner({ enviar_fotos })}
                  />
                </Fila>
                <Fila>
                  <Interruptor
                    etiqueta="Decir cuántas unidades hay al vender por menor"
                    ayuda="Apagado solo dice «sí tengo disponible». Por mayor siempre dice el stock real."
                    valor={valor.stock_visible}
                    alCambiar={(stock_visible) => poner({ stock_visible })}
                  />
                </Fila>
                <Fila>
                  <Interruptor
                    etiqueta="Vender por mayor"
                    ayuda="Solo si el cliente pide «por mayor» o una cantidad, y solo con los productos marcados para venta por mayor."
                    valor={valor.venta_mayor}
                    alCambiar={(venta_mayor) => poner({ venta_mayor })}
                  />
                </Fila>
                {hayIdentificador ? (
                  <Fila>
                    <Interruptor
                      etiqueta="Anotar lo que no está en mi base"
                      ayuda="Guarda la fecha, el WhatsApp del cliente, lo que dio y lo que buscaba para que tu equipo lo registre."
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
                        placeholder="Placas nuevas por registrar"
                      />
                    ) : null}
                  </Fila>
                ) : null}
              </div>
            </Bloque>
          </div>

          <Bloque titulo="4. Qué responde en cada caso" descripcion="Después de estas frases pasa el chat a un vendedor. El asistente nunca cobra ni confirma pagos.">
            <div className="grid gap-4 md:grid-cols-3">
              <Frase etiqueta="Cuando no lo tiene o no hay stock" valor={valor.mensaje_sin_resultado} alCambiar={(mensaje_sin_resultado) => poner({ mensaje_sin_resultado })} />
              {valor.venta_mayor ? (
                <Frase etiqueta="Cuando piden por mayor algo que solo vendes por menor" valor={valor.mensaje_solo_menor} alCambiar={(mensaje_solo_menor) => poner({ mensaje_solo_menor })} />
              ) : null}
              <Frase etiqueta="Cuando el cliente quiere comprar" valor={valor.mensaje_compra} alCambiar={(mensaje_compra) => poner({ mensaje_compra })} />
            </div>
          </Bloque>

          <Bloque titulo="5. Carga tus datos">
            <ol className="grid gap-3 text-sm md:grid-cols-3">
              {hayIdentificador ? (
                <Paso numero="A" titulo="Base de referencias">
                  Sube tu Excel con {valor.campos.filter((c) => c.tipo === 'identificador').map((c) => c.etiqueta).join(' / ')} y sus datos.
                  {alVerBase ? (
                    <button type="button" onClick={alVerBase} className="mt-1 block font-medium text-foreground underline">
                      Abrir Base de referencias
                    </button>
                  ) : null}
                </Paso>
              ) : null}
              <Paso numero={hayIdentificador ? 'B' : 'A'} titulo="Productos">
                Precio, stock, foto{valor.venta_mayor ? ', venta por mayor' : ''}
                {hayFiltros ? ' y «Aplica a»' : ''}. Puedes importarlos desde Excel.
                <Link to="/productos" className="mt-1 block font-medium text-foreground underline">
                  Ir a Productos
                </Link>
              </Paso>
              <Paso numero={hayIdentificador ? 'C' : 'B'} titulo="Prueba">
                Guarda y abre la pestaña «Probar» para conversar con él antes de usarlo con clientes.
              </Paso>
            </ol>
          </Bloque>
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

function Paso({ numero, titulo, children }: { numero: string; titulo: string; children: ReactNode }) {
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

function Frase({ etiqueta, valor, alCambiar }: { etiqueta: string; valor: string; alCambiar: (v: string) => void }) {
  return (
    <div className="grid content-start gap-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{etiqueta}</Label>
      <textarea rows={3} maxLength={200} value={valor} onChange={(e) => alCambiar(e.target.value)} className={cn(CLASE_AREA, 'min-h-0')} />
    </div>
  )
}
