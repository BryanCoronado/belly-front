import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Plus, Send } from 'lucide-react'
import { leerEnvios, type ResumenEnvio } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { TablaResponsiva } from '@/components/TablaResponsiva'
import { Button } from '@/components/ui/button'
import { CLAVE_ENVIOS, ESTADO_ENVIO, fechaEnvio } from './estados'
import { Avance, Estado } from './piezas'

export function Envios() {
  const navegar = useNavigate()
  const consulta = useQuery({
    queryKey: CLAVE_ENVIOS,
    queryFn: leerEnvios,
    refetchInterval: (query) => (query.state.data?.some((envio) => envio.estado === 'enviando') ? 4000 : false),
  })

  return (
    <div className="space-y-8">
      <CabeceraPagina
        titulo="Envíos masivos"
        descripcion="Escribe ahora a un grupo de clientes. Plantilla Meta si la ventana de 24 h está cerrada; texto libre si te escribieron hoy."
        acciones={
          <Button size="lg" className="h-10 rounded-xl bg-[#008069] hover:bg-[#017561]" onClick={() => navegar('/envios/nuevo')}>
            <Plus />
            Nuevo envío
          </Button>
        }
      />

      <TablaResponsiva<ResumenEnvio>
        filas={consulta.data}
        cargando={consulta.isLoading}
        clave={(fila) => String(fila.id)}
        columnas={[
          {
            titulo: 'Envío',
            principal: true,
            celda: (fila) => (
              <Link to={`/envios/${fila.id}`} className="block min-w-0 hover:underline">
                <p className="truncate font-medium">{fila.nombre}</p>
                <p className="truncate text-xs font-normal text-muted-foreground">
                  {fila.modo === 'texto' ? 'Texto libre' : `Plantilla ${fila.plantilla?.name ?? ''}`} · {fechaEnvio(fila.creado)}
                  {fila.creador ? ` · ${fila.creador}` : ''}
                </p>
              </Link>
            ),
          },
          {
            titulo: 'Avance',
            className: 'min-w-48',
            celda: (fila) => (
              <div className="grid gap-1.5">
                <Avance envio={fila} />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {fila.resumen.enviado} de {fila.total} enviados
                  {fila.resumen.fallido ? ` · ${fila.resumen.fallido} con error` : ''}
                </span>
              </div>
            ),
          },
          { titulo: 'Estado', celda: (fila) => <Estado {...ESTADO_ENVIO[fila.estado]} /> },
        ]}
        acciones={(fila) => (
          <Button variant="outline" size="sm" onClick={() => navegar(`/envios/${fila.id}`)}>
            Ver detalle
          </Button>
        )}
        vacio={{ icono: Send, titulo: 'Todavía no hay envíos', texto: 'Arma el primero: gente → mensaje → enviar.' }}
      />

      <p className="text-sm text-[#667781]">
        ¿Prefieres que salga solo a una hora?{' '}
        <Link to="/recordatorios/nuevo" className="font-medium text-[#008069] underline-offset-2 hover:underline">
          Programar un recordatorio
        </Link>
      </p>
    </div>
  )
}
