import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { cancelarCita, leerCitas, type ResumenCita } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { TablaResponsiva } from '@/components/TablaResponsiva'
import { Button } from '@/components/ui/button'
import { avisoError, avisoExito } from '@/lib/avisos'
import { CLAVE_CITAS, ESTADO_CITA, fechaCita } from './estados'

export function Citas() {
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const consulta = useQuery({
    queryKey: CLAVE_CITAS,
    queryFn: () => leerCitas(),
    refetchInterval: 30_000,
  })

  const cancelar = useMutation({
    mutationFn: (id: number) => cancelarCita(id),
    onSuccess: () => {
      avisoExito('Cita cancelada')
      cliente.invalidateQueries({ queryKey: CLAVE_CITAS })
    },
    onError: (error) => avisoError(error, 'No se pudo cancelar'),
  })

  return (
    <div className="space-y-8">
      <CabeceraPagina
        titulo="Citas"
        descripcion="Agenda del cliente. Desde el chat puedes agendar y, si quieres, programar el aviso de WhatsApp con la fecha y hora de la cita."
      />

      <TablaResponsiva<ResumenCita>
        filas={consulta.data}
        cargando={consulta.isLoading}
        clave={(fila) => String(fila.id)}
        columnas={[
          {
            titulo: 'Cita',
            principal: true,
            celda: (fila) => (
              <div className="min-w-0">
                <p className="truncate font-medium">{fila.titulo}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {fila.cliente_nombre || `Cliente #${fila.id_cliente}`}
                  {fila.cliente_telefono ? ` · +${fila.cliente_telefono}` : ''}
                  {fila.creador ? ` · ${fila.creador}` : ''}
                </p>
              </div>
            ),
          },
          {
            titulo: 'Cuándo',
            celda: (fila) => <span className="tabular-nums">{fechaCita(fila.inicio_at)}</span>,
          },
          {
            titulo: 'Estado',
            celda: (fila) => {
              const estado = ESTADO_CITA[fila.estado]
              return <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${estado.clase}`}>{estado.etiqueta}</span>
            },
          },
        ]}
        acciones={(fila) => (
          <div className="flex flex-wrap gap-2">
            {fila.id_recordatorio ? (
              <Button variant="outline" size="sm" className="rounded-lg" onClick={() => navegar('/recordatorios')}>
                Ver aviso
              </Button>
            ) : null}
            {fila.estado === 'programada' || fila.estado === 'confirmada' ? (
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg"
                disabled={cancelar.isPending}
                onClick={() => cancelar.mutate(fila.id)}
              >
                Cancelar
              </Button>
            ) : null}
          </div>
        )}
        vacio={{
          icono: CalendarDays,
          titulo: 'Todavía no hay citas próximas',
          texto: 'Ábrelas desde la ficha del cliente en el chat: fecha, hora y aviso opcional.',
        }}
      />
    </div>
  )
}
