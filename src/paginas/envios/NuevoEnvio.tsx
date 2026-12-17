import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { crearEnvio, leerAudienciaEnvio, leerPlantillasEnvio, type FiltrosClientes, type ModoEnvio } from '@/api'
import { Campo } from '@/components/Campo'
import { SelectorNumero } from '@/components/SelectorNumero'
import { Button } from '@/components/ui/button'
import { useWhatsappConectado } from '@/hooks/use-whatsapp'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { avisoError, avisoExito } from '@/lib/avisos'
import { useModoAhorro } from '@/lib/modo-ahorro'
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
import { rellenarNumeros } from '../difusion/variables'
import { CLAVE_ENVIOS } from './estados'

type Paso = 'gente' | 'mensaje'

const PASOS: { id: Paso; etiqueta: string }[] = [
  { id: 'gente', etiqueta: 'A quién' },
  { id: 'mensaje', etiqueta: 'Mensaje' },
]

function nombrePorDefecto(): string {
  return `Envío del ${new Date().toLocaleDateString('es', { day: 'numeric', month: 'long' })}`
}

export function NuevoEnvio() {
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const ajustes = useAjustesCrm()
  const { ahorro } = useModoAhorro()
  const [paso, setPaso] = useState<Paso>('gente')
  const [alcance, setAlcance] = useState<AlcanceDifusion>('segmento')
  const [filtros, setFiltros] = useState<FiltrosClientes>({})
  const [extras, setExtras] = useState(false)
  const [modo, setModo] = useState<ModoEnvio>('plantilla')
  const [mensaje, setMensaje] = useState('Hola {{nombre}}, …')
  const [idPlantilla, setIdPlantilla] = useState('')
  const [variables, setVariables] = useState<string[]>([])
  const [nombre, setNombre] = useState(nombrePorDefecto)
  const [confirmando, setConfirmando] = useState(false)
  const areaTexto = useRef<HTMLTextAreaElement>(null)
  const { numeros } = useWhatsappConectado()
  const [idAppElegido, setIdAppElegido] = useState<number | null>(null)
  const idApp = idAppElegido ?? numeros[0]?.id ?? null

  const audiencia = useQuery({
    queryKey: [...CLAVE_ENVIOS, 'audiencia', filtros, modo, idApp],
    queryFn: () => leerAudienciaEnvio(filtros, modo, idApp),
  })
  const plantillas = useQuery({
    queryKey: [...CLAVE_ENVIOS, 'plantillas', idApp],
    queryFn: () => leerPlantillasEnvio(idApp),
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
  // Segmento sin filtro = todos contactables. Individual exige elegir cliente.
  const puedeSeguirGente = destinatarios > 0 && (alcance === 'segmento' || hayGente)
  const mensajeListo =
    nombre.trim() !== '' &&
    (modo === 'texto' ? mensaje.trim() !== '' : Boolean(plantilla) && valores.every((v) => v.trim() !== ''))
  const listo = puedeSeguirGente && mensajeListo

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
    }
  }

  const enviar = useMutation({
    mutationFn: () =>
      crearEnvio({
        nombre: nombre.trim(),
        modo,
        filtros,
        id_app: idApp,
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
    onSuccess: (envio) => {
      avisoExito('Envío en marcha', 'Los mensajes salen por tandas.')
      cliente.invalidateQueries({ queryKey: CLAVE_ENVIOS })
      navegar(`/envios/${envio.id}`, { replace: true })
    },
    onError: (error) => {
      setConfirmando(false)
      avisoError(error, 'No se pudo crear el envío')
    },
  })

  function elegirModo(siguiente: ModoEnvio) {
    setModo(siguiente)
    if (siguiente === 'texto') setFiltros((f) => ({ ...f, ventana: f.ventana || 'abierta' }))
    if (siguiente === 'plantilla' && filtros.ventana === 'abierta') setFiltros((f) => ({ ...f, ventana: '' }))
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-3">
        <Link to="/envios" className="inline-flex items-center gap-1.5 text-sm text-[#667781] hover:text-[#111b21]">
          <ArrowLeft className="size-4" />
          Envíos masivos
        </Link>
        <PasoRail pasos={PASOS} actual={paso} alIr={(id) => setPaso(id as Paso)} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {paso === 'gente' ? (
            <div className="space-y-6">
              <Pregunta ayuda="Masivo por etiquetas/etapa, o elige uno/varios clientes concretos.">
                ¿A quién le escribes ahora?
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
                  {!hayGente ? (
                    <p className="text-xs text-[#8696a0]">Sin filtros = todos con WhatsApp. Mejor acota con una etiqueta.</p>
                  ) : null}
                </>
              ) : (
                <BuscadorCliente
                  elegidos={idsCliente}
                  alCambiar={(ids) => setFiltros({ id_cliente: ids.length ? ids : null })}
                />
              )}
              <BarraAcciones
                adelante={{ etiqueta: 'Siguiente: mensaje', alClick: () => setPaso('mensaje') }}
                deshabilitado={!puedeSeguirGente}
              />
            </div>
          ) : null}

          {paso === 'mensaje' ? (
            <div className="space-y-6">
              <Pregunta ayuda="Se envía al confirmar. Las respuestas llegan al chat de quien atiende a cada cliente.">
                ¿Qué les mandas?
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
                      No hay plantillas. En local (mock) deberían aparecer de prueba; con Meta, aprueba plantillas en Business Manager.
                    </p>
                  ) : null}
                </>
              )}
              <Campo etiqueta="Nombre interno del envío" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} />
              <BarraAcciones
                atras={{ etiqueta: 'A quién', alClick: () => setPaso('gente') }}
                adelante={{ etiqueta: `Enviar a ${destinatarios}`, alClick: () => setConfirmando(true) }}
                deshabilitado={!listo}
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
        />
      </div>

      <Dialog open={confirmando} onOpenChange={(v) => (enviar.isPending ? null : setConfirmando(v))}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>¿Enviar ahora a {destinatarios}?</DialogTitle>
            <DialogDescription>
              No se puede deshacer. Las respuestas llegan a los chats asignados.
              {ahorro ? ' Estás en modo ahorro: cada destinatario cuenta para el cupo.' : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setConfirmando(false)} disabled={enviar.isPending}>
              Revisar
            </Button>
            <Button className="rounded-lg bg-[#008069] hover:bg-[#017561]" onClick={() => enviar.mutate()} disabled={enviar.isPending}>
              {enviar.isPending ? '…' : 'Enviar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
