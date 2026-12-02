import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlarmClock, Plus } from 'lucide-react'
import { cancelarRecordatorio, leerRecordatorios, reintentarRecordatorio, type ResumenRecordatorio } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { TablaResponsiva } from '@/components/TablaResponsiva'
import { Button } from '@/components/ui/button'
import { avisoError, avisoExito } from '@/lib/avisos'
import { CLAVE_RECORDATORIOS, ESTADO_RECORDATORIO, fechaRecordatorio } from './estados'

export function Recordatorios() {
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const consulta = useQuery({
    queryKey: CLAVE_RECORDATORIOS,
    queryFn: leerRecordatorios,
    refetchInterval: (query) =>
      query.state.data?.some((fila) => fila.estado === 'programado' || fila.estado === 'enviando') ? 8_000 : false,
  })

  const cancelar = useMutation({
    mutationFn: (id: number) => cancelarRecordatorio(id),
    onSuccess: () => {
      avisoExito('Recordatorio cancelado')
      cliente.invalidateQueries({ queryKey: CLAVE_RECORDATORIOS })
    },
    onError: (error) => avisoError(error, 'No se pudo cancelar'),
  })

  const reintentar = useMutation({
    mutationFn: (id: number) => reintentarRecordatorio(id),
    onSuccess: () => {
      avisoExito('Recordatorio en cola otra vez')
      cliente.invalidateQueries({ queryKey: CLAVE_RECORDATORIOS })
    },
    onError: (error) => avisoError(error, 'No se pudo reintentar'),
  })

  return (
    <div className="space-y-8">
      <CabeceraPagina
        titulo="Recordatorios"
        descripcion="Avisos una vez, todos los días o cada semana. Masivos o a un cliente. Para mandar ya, usa Envíos."
        acciones={
          <Button size="lg" className="h-10 rounded-xl bg-[#008069] hover:bg-[#017561]" onClick={() => navegar('/recordatorios/nuevo')}>
            <Plus />
            Nuevo recordatorio
          </Button>
        }
      />

      <TablaResponsiva<ResumenRecordatorio>
        filas={consulta.data}
        cargando={consulta.isLoading}
        clave={(fila) => String(fila.id)}
        columnas={[
          {
            titulo: 'Recordatorio',
            principal: true,
            celda: (fila) => (
              <div className="min-w-0">
                <p className="truncate font-medium">{fila.nombre}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {fila.modo === 'texto' ? 'Texto libre' : `Plantilla ${fila.plantilla?.name ?? ''}`} · {fila.total}{' '}
                  {fila.total === 1 ? 'cliente' : 'clientes'}
                  {fila.recurrencia === 'diario' ? ' · diario' : fila.recurrencia === 'semanal' ? ' · semanal' : ''}
                  {fila.creador ? ` · ${fila.creador}` : ''}
                </p>
              </div>
            ),
          },
          {
            titulo: 'Sale',
            celda: (fila) => <span className="tabular-nums">{fechaRecordatorio(fila.programado_at)}</span>,
          },
          {
            titulo: 'Estado',
            celda: (fila) => {
              const estado = ESTADO_RECORDATORIO[fila.estado]
              return <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${estado.clase}`}>{estado.etiqueta}</span>
            },
          },
        ]}
        acciones={(fila) => (
          <div className="flex flex-wrap gap-2">
            {fila.id_envio ? (
              <Button variant="outline" size="sm" onClick={() => navegar(`/envios/${fila.id_envio}`)}>
                Ver envío
              </Button>
            ) : null}
            {fila.estado === 'programado' ? (
              <Button variant="outline" size="sm" disabled={cancelar.isPending} onClick={() => cancelar.mutate(fila.id)}>
                Cancelar
              </Button>
            ) : null}
            {fila.estado === 'fallido' ? (
              <div className="flex max-w-64 flex-col items-end gap-1">
                {fila.detalle ? (
                  <span className="truncate text-xs text-rose-600" title={fila.detalle}>
                    {fila.detalle}
                  </span>
                ) : null}
                <Button variant="outline" size="sm" className="rounded-lg" disabled={reintentar.isPending} onClick={() => reintentar.mutate(fila.id)}>
                  Reintentar
                </Button>
              </div>
            ) : null}
          </div>
        )}
        vacio={{
          icono: AlarmClock,
          titulo: 'Nada programado',
          texto: 'Crea un recordatorio: eliges gente, mensaje y hora.',
        }}
      />

      <p className="text-sm text-[#667781]">
        ¿Mandar ahora sin esperar?{' '}
        <Link to="/envios/nuevo" className="font-medium text-[#008069] underline-offset-2 hover:underline">
          Nuevo envío masivo
        </Link>
      </p>
    </div>
  )
}
