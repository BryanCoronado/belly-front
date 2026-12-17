import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { crearCita, leerPlantillasCita, type ModoEnvio, type PlantillaWhatsapp } from '@/api'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { avisoError, avisoExito, avisoInfo } from '@/lib/avisos'
import { CLASE_SELECT } from '../clientes/crm'
import { contarVariables, textoPlantilla } from '../chat/formato'
import { valorDatetimeLocal } from '../difusion/variables'
import { CLAVE_CITAS } from './estados'

type Props = {
  abierto: boolean
  alCerrar: () => void
  idCliente: number
  idConversacion?: number
  nombreCliente?: string
  /** Si el cliente no escribió en 24 h, el aviso debe ir con plantilla Meta. */
  ventanaAbierta?: boolean
}

function mananaDiez(): string {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() + 1)
  fecha.setHours(10, 0, 0, 0)
  return valorDatetimeLocal(fecha)
}

function valoresPorDefecto(plantilla: PlantillaWhatsapp | undefined): string[] {
  if (!plantilla) return []
  const encabezado = textoPlantilla(plantilla, 'HEADER')
  const cuerpo = textoPlantilla(plantilla, 'BODY')
  const total = contarVariables(encabezado) + contarVariables(cuerpo)
  const sugeridos = ['{{nombre}}', '{{fecha_cita}}', '{{hora_cita}}', '{{titulo_cita}}']
  return Array.from({ length: total }, (_, i) => sugeridos[i] ?? '')
}

export function AgendarCitaDialog({
  abierto,
  alCerrar,
  idCliente,
  idConversacion,
  nombreCliente,
  ventanaAbierta = true,
}: Props) {
  const cliente = useQueryClient()
  const [titulo, setTitulo] = useState('Consulta')
  const [inicio, setInicio] = useState(mananaDiez)
  const [notas, setNotas] = useState('')
  const [avisar, setAvisar] = useState(true)
  const [minutos, setMinutos] = useState('30')
  const [mensajeAviso, setMensajeAviso] = useState(
    'Hola {{nombre}}, te recordamos tu cita "{{titulo_cita}}" el {{fecha_cita}} a las {{hora_cita}}.',
  )
  const [modo, setModo] = useState<ModoEnvio>(ventanaAbierta ? 'texto' : 'plantilla')
  const [idPlantilla, setIdPlantilla] = useState('')
  const [variables, setVariables] = useState<string[]>([])

  const modoAviso: ModoEnvio = !ventanaAbierta || modo === 'plantilla' ? 'plantilla' : 'texto'

  const plantillas = useQuery({
    queryKey: ['citas', 'plantillas', idConversacion ?? null],
    queryFn: () => leerPlantillasCita(idConversacion),
    enabled: abierto && avisar && modoAviso === 'plantilla',
    staleTime: 5 * 60_000,
  })

  const plantilla = plantillas.data?.find((p) => p.id === idPlantilla)
  const encabezado = plantilla ? textoPlantilla(plantilla, 'HEADER') : ''
  const cuerpo = plantilla ? textoPlantilla(plantilla, 'BODY') : ''
  const varsEncabezado = contarVariables(encabezado)
  const valores = Array.from(
    { length: contarVariables(encabezado) + contarVariables(cuerpo) },
    (_, i) => variables[i] ?? '',
  )

  useEffect(() => {
    if (!abierto) return
    setModo(ventanaAbierta ? 'texto' : 'plantilla')
  }, [abierto, ventanaAbierta])

  useEffect(() => {
    if (!plantilla) {
      setVariables([])
      return
    }
    setVariables(valoresPorDefecto(plantilla))
  }, [plantilla?.id])

  const resumenAviso = useMemo(() => {
    const n = Number(minutos)
    if (!avisar || !Number.isFinite(n) || n <= 0) return null
    if (n < 60) return `${n} min antes`
    if (n % 60 === 0) return `${n / 60} h antes`
    return `${Math.floor(n / 60)} h ${n % 60} min antes`
  }, [avisar, minutos])

  const avisoListo =
    !avisar ||
    (modoAviso === 'texto'
      ? mensajeAviso.trim() !== ''
      : Boolean(plantilla) && valores.every((v) => v.trim() !== ''))

  const guardar = useMutation({
    mutationFn: () =>
      crearCita({
        id_cliente: idCliente,
        id_conversacion: idConversacion ?? null,
        titulo: titulo.trim() || 'Cita',
        notas: notas.trim() || undefined,
        inicio_at: inicio,
        avisar_antes_minutos: avisar ? Math.max(1, Number(minutos) || 1) : 0,
        ...(avisar
          ? modoAviso === 'texto'
            ? {
                aviso_modo: 'texto' as const,
                aviso_mensaje: mensajeAviso.trim(),
              }
            : {
                aviso_modo: 'plantilla' as const,
                aviso_plantilla: {
                  id: plantilla?.id ?? '',
                  name: plantilla?.name ?? '',
                  language: plantilla?.language ?? 'es',
                  parametros: valores,
                  vista: cuerpo,
                },
              }
          : {}),
      }),
    onSuccess: (cita) => {
      if (cita.id_recordatorio) {
        avisoExito('Cita agendada', 'También quedó el aviso de WhatsApp.')
      } else if (cita.aviso_error) {
        avisoExito('Cita agendada')
        avisoInfo('El aviso no se programó', cita.aviso_error)
      } else {
        avisoExito('Cita agendada', 'Quedó en la agenda.')
      }
      cliente.invalidateQueries({ queryKey: CLAVE_CITAS })
      cliente.invalidateQueries({ queryKey: [...CLAVE_CITAS, 'cliente', idCliente] })
      alCerrar()
      setTitulo('Consulta')
      setInicio(mananaDiez())
      setNotas('')
      setAvisar(true)
      setMinutos('30')
      setMensajeAviso('Hola {{nombre}}, te recordamos tu cita "{{titulo_cita}}" el {{fecha_cita}} a las {{hora_cita}}.')
      setIdPlantilla('')
      setVariables([])
    },
    onError: (error) => avisoError(error, 'No se pudo agendar'),
  })

  return (
    <Dialog open={abierto} onOpenChange={(v) => (!v ? alCerrar() : undefined)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Agendar cita</DialogTitle>
          <DialogDescription>
            {nombreCliente ? `Para ${nombreCliente}. ` : ''}
            Fecha y hora quedan listas para el recordatorio de WhatsApp.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-1">
          <div className="grid gap-1.5">
            <Label htmlFor="cita-titulo">Título</Label>
            <Input
              id="cita-titulo"
              value={titulo}
              maxLength={160}
              onChange={(e) => setTitulo(e.target.value)}
              className="rounded-lg"
              placeholder="Consulta, visita…"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cita-inicio">Fecha y hora</Label>
            <Input
              id="cita-inicio"
              type="datetime-local"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              className="rounded-lg"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cita-notas">Notas (opcional)</Label>
            <textarea
              id="cita-notas"
              value={notas}
              maxLength={4000}
              rows={3}
              onChange={(e) => setNotas(e.target.value)}
              className="min-h-20 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              placeholder="Motivo, dirección, preparación…"
            />
          </div>

          <div className="rounded-xl border bg-muted/40 p-3">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={avisar}
                onChange={(e) => setAvisar(e.target.checked)}
                className="mt-1 size-4 rounded border-input"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">Avisar por WhatsApp antes</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Puedes meter {`{{fecha_cita}}`}, {`{{hora_cita}}`} y {`{{titulo_cita}}`} en el mensaje.
                </span>
              </span>
            </label>

            {avisar ? (
              <div className="mt-3 space-y-3 pl-7">
                <div className="grid gap-1.5">
                  <Label htmlFor="cita-minutos" className="text-xs text-muted-foreground">
                    Minutos antes de la cita {resumenAviso ? `· ${resumenAviso}` : ''}
                  </Label>
                  <Input
                    id="cita-minutos"
                    type="number"
                    min={1}
                    step={1}
                    value={minutos}
                    onChange={(e) => setMinutos(e.target.value)}
                    className="h-9 rounded-lg"
                  />
                  <p className="text-[11px] text-muted-foreground">Si pones 1, sale exactamente 1 minuto antes.</p>
                </div>

                {!ventanaAbierta ? (
                  <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[12px] leading-snug text-amber-900">
                    Pasaron más de 24 h sin mensaje suyo: el aviso tiene que ir con <strong>plantilla Meta</strong>.
                  </p>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setModo('texto')}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        modo === 'texto' ? 'border-[#008069] bg-[#e7f8f2] text-[#008069]' : 'border-border'
                      }`}
                    >
                      Texto libre
                    </button>
                    <button
                      type="button"
                      onClick={() => setModo('plantilla')}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        modo === 'plantilla' ? 'border-[#008069] bg-[#e7f8f2] text-[#008069]' : 'border-border'
                      }`}
                    >
                      Plantilla Meta
                    </button>
                  </div>
                )}

                {modoAviso === 'texto' ? (
                  <div className="grid gap-1.5">
                    <Label className="text-xs text-muted-foreground">Mensaje personalizado</Label>
                    <div className="flex flex-wrap gap-1">
                      {['{{nombre}}', '{{fecha_cita}}', '{{hora_cita}}', '{{titulo_cita}}'].map((token) => (
                        <button
                          key={token}
                          type="button"
                          className="rounded-md border bg-background px-2 py-0.5 text-[11px] hover:border-[#008069]"
                          onClick={() => setMensajeAviso((m) => `${m}${m.endsWith(' ') || m === '' ? '' : ' '}${token}`)}
                        >
                          {token}
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={mensajeAviso}
                      maxLength={4000}
                      rows={4}
                      onChange={(e) => setMensajeAviso(e.target.value)}
                      className="min-h-24 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  </div>
                ) : null}

                {modoAviso === 'plantilla' && (
                  <div className="space-y-2">
                    {plantillas.isLoading ? (
                      <Skeleton className="h-10 w-full rounded-lg" />
                    ) : (
                      <select
                        className={CLASE_SELECT}
                        value={idPlantilla}
                        onChange={(e) => setIdPlantilla(e.target.value)}
                      >
                        <option value="">Elige plantilla aprobada…</option>
                        {plantillas.data?.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.language})
                          </option>
                        ))}
                      </select>
                    )}
                    {valores.length > 0 ? (
                      <div className="space-y-2">
                        {valores.map((valor, indice) => (
                          <div key={indice} className="grid gap-1">
                            <Label className="text-[11px] text-muted-foreground">
                              {indice < varsEncabezado
                                ? `Título · variable ${indice + 1}`
                                : `Cuerpo · {{${indice - varsEncabezado + 1}}}`}
                            </Label>
                            <Input
                              value={valor}
                              maxLength={500}
                              onChange={(e) => {
                                const copia = [...valores]
                                copia[indice] = e.target.value
                                setVariables(copia)
                              }}
                              className="h-9 rounded-lg"
                              placeholder="{{nombre}} o {{fecha_cita}}"
                            />
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" className="rounded-lg" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="rounded-lg bg-[#008069] hover:bg-[#017561]"
            disabled={!inicio || !avisoListo || guardar.isPending}
            onClick={() => guardar.mutate()}
          >
            {guardar.isPending ? 'Guardando…' : 'Agendar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
