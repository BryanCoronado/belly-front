import { Plus, X } from 'lucide-react'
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
}

/** Qué hace el asistente además de conversar: identificar al cliente, buscar en el catálogo, enviar fotos y pasar el pedido. */
export function Herramientas({ valor, plantillas, alCambiar }: Props) {
  const poner = (parcial: Partial<HerramientasIa>) => alCambiar({ ...valor, ...parcial })
  const ponerCampo = (i: number, parcial: Partial<CampoIa>) => poner({ campos: valor.campos.map((c, j) => (j === i ? { ...c, ...parcial } : c)) })
  const hayIdentificador = valor.campos.some((c) => c.tipo === 'identificador')

  return (
    <fieldset className="space-y-4 rounded-xl border p-4">
      <legend className="px-1 text-sm font-semibold">Herramientas</legend>
      <Interruptor
        etiqueta="Buscar en mi catálogo e identificar al cliente"
        ayuda="Busca cada producto en el momento con precio y disponibilidad reales, envía fotos y, al pasar el chat, deja el pedido listo para el vendedor."
        valor={valor.activo}
        alCambiar={(activo) => poner({ activo })}
      />

      {valor.activo ? (
        <>
          <div className="grid gap-2">
            <Label>Empezar con una plantilla</Label>
            <div className="grid gap-2 sm:grid-cols-3">
              {Object.entries(plantillas).map(([clave, plantilla]) => (
                <button
                  key={clave}
                  type="button"
                  onClick={() => alCambiar(plantilla.config)}
                  className="rounded-lg border p-3 text-left transition-colors hover:bg-zinc-50"
                >
                  <span className="block text-sm font-medium">{plantilla.nombre}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{plantilla.descripcion}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Reemplaza lo de abajo. Después ajústalo a tu negocio.</p>
          </div>

          <div className="grid gap-2">
            <Label>Datos que pide al cliente</Label>
            <p className="text-xs text-muted-foreground">
              Con cualquiera de estos sabe qué le sirve. «Lo busca en tu base» (placa, VIN, código de cliente…) trae el resto de datos desde Base de referencias. «Filtra productos»
              (marca, modelo, año, talla…) se compara con «Aplica a» de cada producto.
            </p>
            {valor.campos.length ? (
              <div className="space-y-2">
                {valor.campos.map((campo, i) => (
                  <div key={`${campo.clave}-${i}`} className="grid grid-cols-2 gap-2 rounded-lg bg-zinc-50 p-2 sm:grid-cols-[1fr_10rem_9rem_7rem_auto]">
                    <Input value={campo.etiqueta} maxLength={40} placeholder="Ej.: Placa" onChange={(e) => ponerCampo(i, { etiqueta: e.target.value })} className="h-9 bg-white" aria-label="Nombre del dato" />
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
                      placeholder="Primeros…"
                      title="Si no está completo en tu base, compara solo los primeros caracteres (el VIN comparte los primeros 10 entre vehículos del mismo modelo)."
                      onChange={(e) => ponerCampo(i, { prefijo: e.target.value ? Number(e.target.value) : null })}
                      className="h-9 bg-white"
                      aria-label="Comparar solo los primeros caracteres"
                    />
                    <Button type="button" variant="ghost" size="icon" onClick={() => poner({ campos: valor.campos.filter((_, j) => j !== i) })} aria-label="Quitar" className="text-muted-foreground">
                      <X />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg bg-zinc-50 p-3 text-xs text-muted-foreground">Sin datos: busca solo por lo que el cliente escriba (sirve para tiendas y servicios).</p>
            )}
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

          <div className="space-y-3 rounded-lg border p-3">
            {valor.campos.length ? (
              <Interruptor
                etiqueta="Leer fotos que envía el cliente"
                ayuda="Por ejemplo la tarjeta de propiedad: saca esos datos de la foto. Si no se ven claros, le pide que los escriba; nunca los inventa."
                valor={valor.leer_fotos}
                alCambiar={(leer_fotos) => poner({ leer_fotos })}
              />
            ) : null}
            <Interruptor
              etiqueta="Enviar la foto del producto"
              ayuda="Usa la foto principal que cargaste en Productos."
              valor={valor.enviar_fotos}
              alCambiar={(enviar_fotos) => poner({ enviar_fotos })}
            />
            <Interruptor
              etiqueta="Decir cuántas unidades hay al vender por menor"
              ayuda="Apagado solo dice «sí tengo disponible». Por mayor siempre dice el stock real."
              valor={valor.stock_visible}
              alCambiar={(stock_visible) => poner({ stock_visible })}
            />
            <Interruptor
              etiqueta="Vender por mayor"
              ayuda="Solo si el cliente pide «por mayor» o una cantidad, y solo con los productos marcados para venta por mayor."
              valor={valor.venta_mayor}
              alCambiar={(venta_mayor) => poner({ venta_mayor })}
            />
            {hayIdentificador ? (
              <Interruptor
                etiqueta="Anotar lo que no está en mi base"
                ayuda="Guarda la fecha, el WhatsApp del cliente, lo que dio y lo que buscaba para que tu equipo lo registre."
                valor={valor.registrar_faltantes}
                alCambiar={(registrar_faltantes) => poner({ registrar_faltantes })}
              />
            ) : null}
            {hayIdentificador && valor.registrar_faltantes ? (
              <Input value={valor.nombre_faltantes} maxLength={60} onChange={(e) => poner({ nombre_faltantes: e.target.value })} className="h-9" aria-label="Nombre de la lista" placeholder="Placas nuevas por registrar" />
            ) : null}
          </div>

          <div className="grid gap-3">
            <Frase etiqueta="Cuando no lo tiene o no hay stock" valor={valor.mensaje_sin_resultado} alCambiar={(mensaje_sin_resultado) => poner({ mensaje_sin_resultado })} />
            {valor.venta_mayor ? (
              <Frase etiqueta="Cuando piden por mayor algo que solo vendes por menor" valor={valor.mensaje_solo_menor} alCambiar={(mensaje_solo_menor) => poner({ mensaje_solo_menor })} />
            ) : null}
            <Frase etiqueta="Cuando el cliente quiere comprar" valor={valor.mensaje_compra} alCambiar={(mensaje_compra) => poner({ mensaje_compra })} />
            <p className="text-xs text-muted-foreground">Después de estas frases pasa el chat a un vendedor. El asistente nunca cobra ni confirma pagos.</p>
          </div>
        </>
      ) : null}
    </fieldset>
  )
}

function Frase({ etiqueta, valor, alCambiar }: { etiqueta: string; valor: string; alCambiar: (v: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{etiqueta}</Label>
      <textarea rows={2} maxLength={200} value={valor} onChange={(e) => alCambiar(e.target.value)} className={cn(CLASE_AREA, 'min-h-0')} />
    </div>
  )
}
