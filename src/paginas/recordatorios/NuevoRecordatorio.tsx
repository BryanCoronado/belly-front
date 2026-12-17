import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import {
  crearRecordatorio,
  leerAudienciaRecordatorio,
  leerPlantillasRecordatorio,
  type FiltrosClientes,
  type ModoEnvio,
  type RecurrenciaRecordatorio,
} from '@/api'
import { Campo } from '@/components/Campo'
import { SelectorNumero } from '@/components/SelectorNumero'
import { Button } from '@/components/ui/button'
import { useWhatsappConectado } from '@/hooks/use-whatsapp'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { avisoError, avisoExito } from '@/lib/avisos'
import { contarVariables, textoPlantilla } from '../chat/formato'
import { useAjustesCrm } from '../clientes/crm'
import {
  BarraAcciones,
  BuscadorCliente,
  EditorPlantilla,
  EditorTexto,
  FiltrosExtra,
  ModoMensaje,
  PanelLateral,
  PasoRail,
  Pregunta,
  SelectorAlcance,
  SelectorEtiquetas,
  etiquetasDe,
  hayDestinatariosElegidos,
  idsClienteDe,
  type AlcanceDifusion,
} from '../difusion/piezas'
import { enUnaHora, rellenarNumeros } from '../difusion/variables'
import { CLAVE_RECORDATORIOS, fechaRecordatorio } from './estados'

type Paso = 'gente' | 'mensaje' | 'cuando'

const PASOS: { id: Paso; etiqueta: string }[] = [
  { id: 'gente', etiqueta: 'A quién' },
  { id: 'mensaje', etiqueta: 'Mensaje' },
  { id: 'cuando', etiqueta: 'Cuándo' },
]

function nombrePorDefecto(): string {
  return `Recordatorio del ${new Date().toLocaleDateString('es', { day: 'numeric', month: 'long' })}`
}

export function NuevoRecordatorio() {
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const ajustes = useAjustesCrm()
  const [paso, setPaso] = useState<Paso>('gente')
  const [alcance, setAlcance] = useState<AlcanceDifusion>('segmento')
  const [filtros, setFiltros] = useState<FiltrosClientes>({})
  const [extras, setExtras] = useState(false)
  const [nombresClientes, setNombresClientes] = useState<Record<number, string>>({})
  const [modo, setModo] = useState<ModoEnvio>('plantilla')
  const [mensaje, setMensaje] = useState('Hola {{nombre}}, te recordamos que…')
  const [idPlantilla, setIdPlantilla] = useState('')
  const [variables, setVariables] = useState<string[]>([])
  const [nombre, setNombre] = useState(nombrePorDefecto)
  const [cuando, setCuando] = useState(enUnaHora)
  const [recurrencia, setRecurrencia] = useState<RecurrenciaRecordatorio>('una_vez')
  const [confirmando, setConfirmando] = useState(false)
  const areaTexto = useRef<HTMLTextAreaElement>(null)
  const { numeros } = useWhatsappConectado()
  const [idAppElegido, setIdAppElegido] = useState<number | null>(null)
  const idApp = idAppElegido ?? numeros[0]?.id ?? null

  const audiencia = useQuery({
    queryKey: [...CLAVE_RECORDATORIOS, 'audiencia', filtros, modo, idApp],
    queryFn: () => leerAudienciaRecordatorio(filtros, modo, idApp),
  })
  const plantillas = useQuery({
    queryKey: [...CLAVE_RECORDATORIOS, 'plantillas', idApp],
    queryFn: () => leerPlantillasRecordatorio(idApp),
    staleTime: 5 * 60_000,
    retry: 1,
  })

  const plantilla = plantillas.data?.find((p) => p.id === idPlantilla)
  const encabezado = plantilla ? textoPlantilla(plantilla, 'HEADER') : ''
  const cuerpo = plantilla ? textoPlantilla(plantilla, 'BODY') : ''
  const variablesEncabezado = contarVariables(encabezado)
  const totalVariables = variablesEncabezado + contarVariables(cuerpo)
  const valores = Array.from({ length: totalVariables }, (_, i) => variables[i] ?? '')
  const elegidas = etiquetasDe(filtros)
  const idsCliente = idsClienteDe(filtros)
  const destinatarios = audiencia.data ? (modo === 'texto' ? audiencia.data.en_ventana : audiencia.data.total) : 0
  const hayGente = hayDestinatariosElegidos(filtros)
  const mensajeListo = modo === 'texto' ? mensaje.trim() !== '' : Boolean(plantilla) && valores.every((v) => v.trim() !== '')
  const listo = hayGente && destinatarios > 0 && mensajeListo && nombre.trim() !== '' && cuando !== ''

  const resumenFiltros = useMemo(() => {
    const partes: string[] = []
    if (alcance === 'individual') {
      for (const id of idsCliente) partes.push(nombresClientes[id] ?? `#${id}`)
      return partes
    }
    for (const id of elegidas) {
      const et = ajustes.data?.etiquetas.find((e) => e.id === id)
      if (et) partes.push(et.nombre)
    }
    if (filtros.id_etapa) {
      const etapa = ajustes.data?.etapas.find((e) => e.id === filtros.id_etapa)
      if (etapa) partes.push(etapa.nombre)
    }
    if (filtros.id_tipo != null) {
      const tipo = ajustes.data?.tipos.find((t) => t.id === filtros.id_tipo)
      if (tipo) partes.push(tipo.nombre)
      else if (filtros.id_tipo === 0) partes.push('Sin tipo')
    }
    return partes
  }, [ajustes.data, elegidas, filtros.id_etapa, filtros.id_tipo, alcance, idsCliente, nombresClientes])

  const guardar = useMutation({
    mutationFn: () =>
      crearRecordatorio({
        nombre: nombre.trim(),
        modo,
        filtros,
        id_app: idApp,
        programado_at: new Date(cuando).toISOString(),
        recurrencia,
        ...(modo === 'texto'
          ? { mensaje: mensaje.trim() }
          : {
              plantilla: {
                id: plantilla?.id ?? '',
                name: plantilla?.name ?? '',
                language: plantilla?.language ?? 'es',
                parametros: valores,
                vista: rellenarNumeros(cuerpo, valores, variablesEncabezado),
              },
            }),
      }),
    onSuccess: () => {
      avisoExito('Recordatorio programado')
      cliente.invalidateQueries({ queryKey: CLAVE_RECORDATORIOS })
      navegar('/recordatorios', { replace: true })
    },
    onError: (error) => {
      setConfirmando(false)
      avisoError(error, 'No se pudo programar')
    },
  })

  function elegirAlcance(siguiente: AlcanceDifusion) {
    setAlcance(siguiente)
    if (siguiente === 'individual') {
      setFiltros((f) => ({ id_cliente: f.id_cliente ?? null }))
      setExtras(false)
    } else {
      setFiltros((f) => {
        const { id_cliente: _omit, ...rest } = f
        return rest
      })
      setNombresClientes({})
    }
  }

  function elegirModo(siguiente: ModoEnvio) {
    setModo(siguiente)
    if (siguiente === 'texto') setFiltros((f) => ({ ...f, ventana: f.ventana || 'abierta' }))
    if (siguiente === 'plantilla' && filtros.ventana === 'abierta') setFiltros((f) => ({ ...f, ventana: '' }))
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-3">
        <Link to="/recordatorios" className="inline-flex items-center gap-1.5 text-sm text-[#667781] hover:text-[#111b21]">
          <ArrowLeft className="size-4" />
          Recordatorios
        </Link>
        <PasoRail pasos={PASOS} actual={paso} alIr={(id) => setPaso(id as Paso)} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {paso === 'gente' ? (
            <div className="space-y-6">
              <Pregunta ayuda="Masivo = varios por etiqueta/etapa. Individual = uno o unos pocos clientes concretos.">
                ¿A quién le recordamos?
              </Pregunta>
              <SelectorAlcance alcance={alcance} alElegir={elegirAlcance} />

              {alcance === 'segmento' ? (
                <>
                  <SelectorEtiquetas
                    etiquetas={ajustes.data?.etiquetas ?? []}
                    elegidas={elegidas}
                    alCambiar={(ids) => setFiltros({ ...filtros, id_etiqueta: ids.length ? ids : null })}
                  />
                  <button type="button" className="text-sm text-[#008069] hover:underline" onClick={() => setExtras((v) => !v)}>
                    {extras ? 'Ocultar etapa y tipo' : 'Filtrar también por etapa, tipo o actividad'}
                  </button>
                  {extras ? (
                    <FiltrosExtra
                      filtros={filtros}
                      alCambiar={setFiltros}
                      etapas={ajustes.data?.etapas ?? []}
                      tipos={ajustes.data?.tipos ?? []}
                    />
                  ) : null}
                </>
              ) : (
                <BuscadorCliente
                  elegidos={idsCliente}
                  alCambiar={(ids, nombres) => {
                    setNombresClientes(nombres)
                    setFiltros({ id_cliente: ids.length ? ids : null })
                  }}
                />
              )}

              <BarraAcciones
                adelante={{
                  etiqueta: 'Siguiente: mensaje',
                  alClick: () => setPaso('mensaje'),
                }}
                deshabilitado={!hayGente || destinatarios === 0}
              />
            </div>
          ) : null}

          {paso === 'mensaje' ? (
            <div className="space-y-6">
              <Pregunta ayuda="Personaliza con nombre, fecha, hora de cita… Cada cliente recibe su versión.">
                ¿Qué les dices?
              </Pregunta>
              <SelectorNumero
                numeros={numeros}
                idApp={idApp}
                alElegir={(id) => {
                  setIdAppElegido(id)
                  setIdPlantilla('')
                  setVariables([])
                }}
              />
              <ModoMensaje modo={modo} alElegir={elegirModo} />
              {modo === 'texto' ? (
                <EditorTexto mensaje={mensaje} alCambiar={setMensaje} areaRef={areaTexto} />
              ) : (
                <>
                  <EditorPlantilla
                    plantillas={plantillas.data}
                    cargando={plantillas.isLoading}
                    idPlantilla={idPlantilla}
                    alElegir={(id) => {
                      setIdPlantilla(id)
                      setVariables([])
                    }}
                    valores={valores}
                    alCambiarValores={setVariables}
                    variablesEncabezado={variablesEncabezado}
                  />
                  {!plantillas.isLoading && (plantillas.data?.length ?? 0) === 0 ? (
                    <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      No hay plantillas aprobadas. En local con mock verás plantillas de prueba; con Meta real, crea y aprueba
                      plantillas en Business Manager.
                    </p>
                  ) : null}
                </>
              )}
              <BarraAcciones
                atras={{ etiqueta: 'A quién', alClick: () => setPaso('gente') }}
                adelante={{ etiqueta: 'Siguiente: cuándo', alClick: () => setPaso('cuando') }}
                deshabilitado={!mensajeListo}
              />
            </div>
          ) : null}

          {paso === 'cuando' ? (
            <div className="space-y-6">
              <Pregunta ayuda="Una vez, todos los días o cada semana a la misma hora. La audiencia se recalcula en cada salida.">
                ¿Cuándo sale?
              </Pregunta>
              <div className="grid max-w-xl gap-4 sm:grid-cols-2">
                <Campo etiqueta="Primera salida" type="datetime-local" value={cuando} onChange={(e) => setCuando(e.target.value)} />
                <Campo etiqueta="Nombre interno" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} />
              </div>
              <div className="grid max-w-xl gap-2">
                <p className="text-xs font-medium text-[#667781]">Repetición</p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'una_vez', etiqueta: 'Una vez' },
                      { id: 'diario', etiqueta: 'Todos los días' },
                      { id: 'semanal', etiqueta: 'Cada semana' },
                    ] as const
                  ).map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setRecurrencia(op.id)}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                        recurrencia === op.id
                          ? 'border-[#008069] bg-[#e7f8f2] text-[#008069]'
                          : 'border-[#e9edef] text-[#111b21] hover:border-[#d1d7db]'
                      }`}
                    >
                      {op.etiqueta}
                    </button>
                  ))}
                </div>
                {recurrencia !== 'una_vez' ? (
                  <p className="text-xs text-[#8696a0]">
                    Después de cada envío se programa solo la siguiente salida (
                    {recurrencia === 'diario' ? 'mañana' : 'en 7 días'} a la misma hora).
                  </p>
                ) : null}
              </div>
              <BarraAcciones
                atras={{ etiqueta: 'Mensaje', alClick: () => setPaso('mensaje') }}
                adelante={{ etiqueta: 'Programar', alClick: () => setConfirmando(true) }}
                deshabilitado={!listo}
                etiquetaAdelante="Programar"
              />
            </div>
          ) : null}
        </div>

        <PanelLateral
          titulo="Así se ve en el chat"
          llega={destinatarios}
          cargando={audiencia.isFetching && !audiencia.data}
          datos={audiencia.data}
          modo={modo}
          mensaje={mensaje}
          plantilla={plantilla}
          encabezado={encabezado}
          cuerpo={cuerpo}
          valores={valores}
          desde={variablesEncabezado}
          hijosExtra={
            cuando ? (
              <p className="text-center text-xs text-[#667781]">
                Programado para <span className="font-medium text-[#111b21]">{fechaRecordatorio(new Date(cuando).toISOString())}</span>
              </p>
            ) : null
          }
        />
      </div>

      <Dialog open={confirmando} onOpenChange={(v) => (guardar.isPending ? null : setConfirmando(v))}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Programar para {destinatarios} {destinatarios === 1 ? 'cliente' : 'clientes'}
            </DialogTitle>
            <DialogDescription>
              {recurrencia === 'diario'
                ? 'Todos los días desde '
                : recurrencia === 'semanal'
                  ? 'Cada semana desde '
                  : 'Sale el '}
              {fechaRecordatorio(cuando ? new Date(cuando).toISOString() : null)}
              {resumenFiltros.length ? ` · ${resumenFiltros.join(', ')}` : ''}. Puedes cancelarlo mientras esté pendiente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setConfirmando(false)} disabled={guardar.isPending}>
              Revisar
            </Button>
            <Button
              className="rounded-lg bg-[#008069] hover:bg-[#017561]"
              onClick={() => guardar.mutate()}
              disabled={guardar.isPending}
            >
              {guardar.isPending ? '…' : 'Confirmar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
