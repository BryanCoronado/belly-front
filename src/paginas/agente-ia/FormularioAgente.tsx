import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, LoaderCircle, Save, Trash2 } from 'lucide-react'
import { COLORES_AGENTE, eliminarAgenteIa, guardarAgenteIa, type DatosAgenteIa, type DetalleAgenteIa, type LlaveIa, type PlantillaIa, type TonoAgente } from '@/api'
import { Campo } from '@/components/Campo'
import { ConfirmarAccion } from '@/components/ConfirmarAccion'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { avisoError, avisoExito } from '@/lib/avisos'
import { cn } from '@/lib/utils'
import { Interruptor, Numero, Palabras, Seleccion } from '../automatizacion/controles'
import { CLASE_AREA, CLAVE_IA, MODELOS, TONOS, claveAgente, errorDeNombre } from './claves'
import { Herramientas, type ModoCatalogo } from './Herramientas'

const EJEMPLO_INSTRUCCIONES = `Ejemplo:
- Saluda y pregunta en qué puedes ayudar.
- Responde dudas de horarios, envíos y pagos.
- Si quiere comprar, pregunta qué necesita y pásalo a una persona.`

function datosDe(agente: DetalleAgenteIa): DatosAgenteIa {
  return {
    nombre: agente.nombre,
    color: agente.color || '#c026d3',
    id_llave: agente.id_llave ?? null,
    activo: agente.activo,
    modelo: agente.modelo,
    instrucciones: agente.instrucciones,
    tono: agente.tono,
    usar_catalogo: agente.usar_catalogo,
    max_respuestas: agente.max_respuestas,
    palabras_traspaso: agente.palabras_traspaso,
    mensaje_traspaso: agente.mensaje_traspaso,
    temperatura: agente.temperatura,
    herramientas: agente.herramientas,
  }
}

const modoDe = (datos: DatosAgenteIa): ModoCatalogo => (datos.herramientas.activo ? 'buscar' : datos.usar_catalogo ? 'leer' : 'no')

export type SeccionAgente = 'general' | 'catalogo'

type FormularioAgenteProps = {
  agente: DetalleAgenteIa
  modelos: string[]
  plantillas: Record<string, PlantillaIa>
  llaves: LlaveIa[]
  otrosNombres: string[]
  seccion: SeccionAgente
  alEliminar: () => void
  alVerBase?: () => void
}

/** Las secciones comparten un solo formulario: los cambios no se pierden al cambiar de pestaña. */
export function FormularioAgente({ agente, modelos, plantillas, llaves, otrosNombres, seccion, alEliminar, alVerBase }: FormularioAgenteProps) {
  const cliente = useQueryClient()
  const [datos, setDatos] = useState<DatosAgenteIa>(() => datosDe(agente))
  const [guardados, setGuardados] = useState(() => JSON.stringify(datosDe(agente)))
  const [borrar, setBorrar] = useState(false)
  const sinGuardar = JSON.stringify(datos) !== guardados
  const poner = (parcial: Partial<DatosAgenteIa>) => setDatos((actual) => ({ ...actual, ...parcial }))
  const ponerHerramientas = (parcial: Partial<DatosAgenteIa['herramientas']>) => poner({ herramientas: { ...datos.herramientas, ...parcial } })
  const errorNombre = errorDeNombre(datos.nombre, otrosNombres)
  const modo = modoDe(datos)

  const cambiarModo = (nuevo: ModoCatalogo) =>
    poner({ usar_catalogo: nuevo !== 'no', herramientas: { ...datos.herramientas, activo: nuevo === 'buscar' } })

  useEffect(() => {
    if (!sinGuardar) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [sinGuardar])

  const refrescar = () => {
    void cliente.invalidateQueries({ queryKey: CLAVE_IA })
    void cliente.invalidateQueries({ queryKey: ['reparto'] })
  }

  const guardar = useMutation({
    mutationFn: () => guardarAgenteIa(datos, agente.id),
    onSuccess: (nuevo) => {
      const limpios = datosDe(nuevo)
      setDatos(limpios)
      setGuardados(JSON.stringify(limpios))
      cliente.setQueryData(claveAgente(agente.id), nuevo)
      refrescar()
      avisoExito('Asistente guardado')
    },
    onError: (error) => avisoError(error, 'No se pudo guardar'),
  })

  const eliminar = useMutation({
    mutationFn: () => eliminarAgenteIa(agente.id),
    onSuccess: () => {
      avisoExito('Asistente eliminado')
      setBorrar(false)
      refrescar()
      alEliminar()
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar'),
  })

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (errorNombre) {
      avisoError(new Error(errorNombre), 'Revisa el nombre')
      return
    }
    guardar.mutate()
  }

  return (
    <form onSubmit={enviar} className="space-y-5" noValidate>
      <div className={cn('grid gap-6 lg:grid-cols-2', seccion !== 'general' && 'hidden')}>
        <div className="space-y-5">
          <div className="grid items-start gap-4 sm:grid-cols-[1fr_auto]">
            <Campo
              etiqueta="Nombre"
              value={datos.nombre}
              maxLength={60}
              onChange={(e) => poner({ nombre: e.target.value })}
              required
              ayuda="Así se presenta con tus clientes."
              error={errorNombre}
            />
            <div className="rounded-xl border px-3 py-2 sm:mt-6">
              <Interruptor etiqueta="Encendido" valor={datos.activo} alCambiar={(activo) => poner({ activo })} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {COLORES_AGENTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Color ${color}`}
                  onClick={() => poner({ color })}
                  className={cn('size-8 rounded-full ring-offset-2', datos.color === color && 'ring-2 ring-foreground')}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Llave de OpenAI</span>
            <select
              className="h-10 rounded-lg border bg-transparent px-3"
              value={datos.id_llave ?? ''}
              onChange={(e) => poner({ id_llave: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">La primera llave guardada</option>
              {llaves.map((llave) => (
                <option key={llave.id} value={llave.id}>
                  {llave.nombre} · {llave.pista}
                </option>
              ))}
            </select>
            <span className="text-xs text-muted-foreground">Puede usar la misma que otro asistente u otra cuenta.</span>
          </label>

          <div className="grid gap-2">
            <Label>Forma de hablar</Label>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(TONOS) as TonoAgente[]).map((tono) => (
                <button
                  key={tono}
                  type="button"
                  onClick={() => poner({ tono })}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
                    datos.tono === tono ? 'border-zinc-800 bg-zinc-800 text-white' : 'hover:bg-zinc-50',
                  )}
                >
                  {TONOS[tono]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="instrucciones">Qué debe hacer</Label>
              <span className="text-xs text-muted-foreground tabular-nums">{datos.instrucciones.length}/8000</span>
            </div>
            <textarea
              id="instrucciones"
              rows={10}
              maxLength={8000}
              value={datos.instrucciones}
              onChange={(e) => poner({ instrucciones: e.target.value })}
              placeholder={EJEMPLO_INSTRUCCIONES}
              className={CLASE_AREA}
            />
            <p className="text-xs text-muted-foreground">Escríbele como a un empleado nuevo. Precios, horarios y políticas van en «Lo que sabe».</p>
          </div>
        </div>

        <div className="space-y-5">
          <section className="space-y-4 rounded-xl border p-4">
            <div>
              <h3 className="text-sm font-semibold">Cuándo pasa el chat a una persona</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Siempre lo pasa si el cliente pide hablar con alguien, quiere comprar, reclama o el asistente no sabe responder. A quién le llega lo decide el
                Reparto de chats.
              </p>
            </div>
            <Palabras
              etiqueta="También si el cliente escribe"
              valores={datos.palabras_traspaso}
              alCambiar={(palabras_traspaso) => poner({ palabras_traspaso })}
              maximo={30}
              largo={40}
              ejemplo="asesor, humano, reclamo…"
            />
            <Mensaje
              id="mensaje-traspaso"
              etiqueta="Qué le dice al cliente"
              valor={datos.mensaje_traspaso}
              largo={300}
              alCambiar={(mensaje_traspaso) => poner({ mensaje_traspaso })}
              ayuda="Vacío: pasa el chat sin avisar."
            />
            {modo === 'buscar' ? (
              <Plegable titulo="Mensajes según el motivo" ayuda="Al vender con tu catálogo, usa estas frases en lugar del mensaje de arriba.">
                <Mensaje
                  id="mensaje-compra"
                  etiqueta="Cuando quiere comprar"
                  valor={datos.herramientas.mensaje_compra}
                  alCambiar={(mensaje_compra) => ponerHerramientas({ mensaje_compra })}
                />
                <Mensaje
                  id="mensaje-sin-resultado"
                  etiqueta="Cuando no lo encuentra o no hay stock"
                  valor={datos.herramientas.mensaje_sin_resultado}
                  alCambiar={(mensaje_sin_resultado) => ponerHerramientas({ mensaje_sin_resultado })}
                />
                {datos.herramientas.venta_mayor ? (
                  <Mensaje
                    id="mensaje-solo-menor"
                    etiqueta="Cuando pide por mayor algo que no se vende así"
                    valor={datos.herramientas.mensaje_solo_menor}
                    alCambiar={(mensaje_solo_menor) => ponerHerramientas({ mensaje_solo_menor })}
                  />
                ) : null}
              </Plegable>
            ) : null}
          </section>

          <Plegable titulo="Opciones avanzadas" ayuda="Modelo, creatividad y límite de respuestas.">
            <Seleccion
              etiqueta="Modelo"
              valor={datos.modelo}
              alCambiar={(modelo) => poner({ modelo })}
              opciones={modelos.map((m) => ({ valor: m, etiqueta: MODELOS[m] ?? m }))}
            />
            <div className="grid gap-2">
              <Label htmlFor="creatividad">Creatividad</Label>
              <input
                id="creatividad"
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={datos.temperatura}
                onChange={(e) => poner({ temperatura: Number(e.target.value) })}
                className="w-full accent-zinc-800"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Responde siempre igual</span>
                <span>Varía sus respuestas</span>
              </div>
            </div>
            <Numero
              etiqueta="Pasa a una persona después de"
              valor={datos.max_respuestas}
              min={1}
              max={100}
              alCambiar={(max_respuestas) => poner({ max_respuestas })}
              ayuda="Respuestas del asistente en el mismo chat. En modo ahorro el tope es 2."
            />
          </Plegable>
        </div>
      </div>

      <div className={cn(seccion !== 'catalogo' && 'hidden')}>
        <Herramientas
          valor={datos.herramientas}
          modo={modo}
          plantillas={plantillas}
          alCambiar={(herramientas) => poner({ herramientas })}
          alCambiarModo={cambiarModo}
          alVerBase={alVerBase}
        />
      </div>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-t bg-white/95 px-4 py-3 backdrop-blur md:-mx-5 md:px-5">
        <Button type="button" variant="ghost" className="text-rose-600 hover:text-rose-700" onClick={() => setBorrar(true)}>
          <Trash2 />
          Eliminar
        </Button>
        {sinGuardar ? <span className="ml-auto text-xs font-medium text-amber-600">Cambios sin guardar</span> : null}
        <Button type="submit" className={cn(!sinGuardar && 'ml-auto')} disabled={!sinGuardar || guardar.isPending || errorNombre !== null}>
          {guardar.isPending ? <LoaderCircle className="animate-spin" /> : <Save />}
          Guardar
        </Button>
      </div>

      <ConfirmarAccion
        abierto={borrar}
        titulo="¿Eliminar este asistente?"
        texto={`«${agente.nombre}» y todo lo que sabe se borrarán. Si está en el reparto, esos chats seguirán por «Cuando pase a una persona».`}
        etiqueta="Eliminar"
        cargando={eliminar.isPending}
        alCerrar={() => setBorrar(false)}
        alConfirmar={() => eliminar.mutate()}
      />
    </form>
  )
}

function Mensaje({
  id,
  etiqueta,
  valor,
  alCambiar,
  largo = 200,
  ayuda,
}: {
  id: string
  etiqueta: string
  valor: string
  alCambiar: (valor: string) => void
  largo?: number
  ayuda?: string
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <textarea id={id} rows={2} maxLength={largo} value={valor} onChange={(e) => alCambiar(e.target.value)} className={cn(CLASE_AREA, 'min-h-0')} />
      {ayuda ? <p className="text-xs text-muted-foreground">{ayuda}</p> : null}
    </div>
  )
}

function Plegable({ titulo, ayuda, children }: { titulo: string; ayuda: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="block text-sm font-semibold">{titulo}</span>
          <span className="block text-xs text-muted-foreground">{ayuda}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t px-4 py-4">{children}</div>
    </details>
  )
}
