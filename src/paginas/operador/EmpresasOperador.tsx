import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, CreditCard, LogIn, Search, Smartphone, UserRound } from 'lucide-react'
import { abrirSesionEmpresa, asignarPlanEmpresa, cambiarEstadoEmpresa, entrarComoEmpresa, listarEmpresasOperador, listarPlanes, type EmpresaOperador } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { TablaResponsiva } from '@/components/TablaResponsiva'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { avisoError, avisoExito } from '@/lib/avisos'
import { etiquetaPais, formatearTelefono } from '@/lib/paises'
import { fechaSuscripcion, quedanDias } from '@/lib/suscripcion'
import { CuentaEmpresaOperador } from './CuentaEmpresaOperador'
import { SuscripcionEmpresa } from './SuscripcionEmpresa'

const CLAVE = ['operador-empresas']

export function EmpresasOperador() {
  const cliente = useQueryClient()
  const [busqueda, setBusqueda] = useState('')
  const [ficha, setFicha] = useState<EmpresaOperador | null>(null)
  const [suscripcion, setSuscripcion] = useState<EmpresaOperador | null>(null)
  const consulta = useQuery({ queryKey: CLAVE, queryFn: listarEmpresasOperador })
  const planes = useQuery({ queryKey: ['operador-planes'], queryFn: () => listarPlanes() })
  const estado = useMutation({
    mutationFn: ({ id, activa }: { id: number; activa: boolean }) => cambiarEstadoEmpresa(id, activa),
    onSuccess: (_datos, { activa }) => {
      avisoExito(activa ? 'Empresa activa' : 'Empresa pausada')
      void cliente.invalidateQueries({ queryKey: CLAVE })
    },
    onError: (error) => avisoError(error, 'No se pudo cambiar el estado'),
  })
  const entrar = useMutation({
    mutationFn: (id: number) => entrarComoEmpresa(id),
    onSuccess: (sesion) => abrirSesionEmpresa(sesion),
    onError: (error) => avisoError(error, 'No se pudo entrar a esa cuenta'),
  })
  const plan = useMutation({
    mutationFn: ({ id, id_plan }: { id: number; id_plan: number }) => asignarPlanEmpresa(id, id_plan),
    onSuccess: () => {
      avisoExito('Plan asignado')
      void cliente.invalidateQueries({ queryKey: CLAVE })
    },
    onError: (error) => avisoError(error, 'No se pudo cambiar el plan'),
  })

  const filas = (consulta.data ?? []).filter((fila) => !fila.propia)
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) {
      return filas
    }
    return filas.filter((fila) =>
      [fila.nombre, fila.admin_nombre, fila.admin_correo, fila.admin_celular, fila.admin_usuario, fila.numero_doc, fila.slug, etiquetaPais(fila.codigo_pais)]
        .some((valor) => (valor ?? '').toLowerCase().includes(q)),
    )
  }, [filas, busqueda])

  return (
    <div className="space-y-6">
      <CabeceraPagina
        titulo="Empresas"
        descripcion="Cuentas con el teléfono y el país con el que se registraron. Puedes ver el detalle, cambiarles el plan o pausarlas."
      />

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar empresa, correo, teléfono o país"
          className="pl-9"
        />
      </div>

      <TablaResponsiva
        filas={visibles}
        cargando={consulta.isPending}
        clave={(fila) => String(fila.id)}
        vacio={{
          icono: Building2,
          titulo: busqueda ? 'Nada coincide' : 'Aún no hay empresas',
          texto: busqueda ? 'Prueba con otro nombre o correo.' : 'Cuando alguien se registre, aparece aquí.',
        }}
        columnas={[
          {
            titulo: 'Empresa',
            principal: true,
            celda: (fila) => (
              <div className="min-w-0">
                <p className="truncate font-medium">{fila.nombre}</p>
                <p className="truncate text-xs text-muted-foreground">{fechaCorta(fila.creada)}</p>
              </div>
            ),
          },
          {
            titulo: 'Admin',
            celda: (fila) => (
              <div className="min-w-0">
                <p className="truncate">{fila.admin_nombre || '—'}</p>
                <p className="truncate text-xs text-muted-foreground">{fila.admin_correo || ''}</p>
                <p className="truncate text-xs text-muted-foreground">{formatearTelefono(fila.admin_celular)}</p>
              </div>
            ),
          },
          {
            titulo: 'País',
            celda: (fila) => <span className="text-sm">{etiquetaPais(fila.codigo_pais)}</span>,
          },
          {
            titulo: 'Plan',
            celda: (fila) => (
              <div className="space-y-1">
                <select
                  className="h-9 max-w-[10rem] rounded-md border bg-background px-2 text-sm"
                  value={fila.id_plan || ''}
                  disabled={plan.isPending}
                  onChange={(evento) => plan.mutate({ id: fila.id, id_plan: Number(evento.target.value) })}
                >
                  {(planes.data ?? []).filter((item) => item.activo || item.colaborador || item.id === fila.id_plan).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nombre}
                      {item.colaborador ? ' · sin límites ni cobro' : item.precio_mensual ? ` · S/${item.precio_mensual}` : ''}
                    </option>
                  ))}
                </select>
                {planes.data?.find((item) => item.id === fila.id_plan)?.colaborador ? (
                  <p className="text-xs font-medium text-violet-700">Colaborador · todo incluido</p>
                ) : fila.propia ? null : (
                  <EstadoCuentaTexto fila={fila} />
                )}
              </div>
            ),
          },
          {
            titulo: 'Uso del mes',
            celda: (fila) => (
              <span className="text-xs text-muted-foreground">
                {fila.uso?.conversaciones ?? 0}/{fila.limites?.conversaciones || '∞'} chats · {fila.uso?.personas ?? fila.personas}/{fila.limites?.personas || '∞'} pers.
              </span>
            ),
          },
          {
            titulo: 'WhatsApp',
            celda: (fila) =>
              fila.whatsapp ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <Smartphone className="size-3.5" />
                  Conectado
                </span>
              ) : (
                <span className="text-muted-foreground">Sin número</span>
              ),
          },
          {
            titulo: 'Estado',
            celda: (fila) =>
              fila.estado === 1 ? <Badge variant="secondary">Activa</Badge> : <Badge variant="outline">Pausada</Badge>,
          },
        ]}
        acciones={(fila) => (
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" onClick={() => entrar.mutate(fila.id)} disabled={entrar.isPending}>
              <LogIn />
              Entrar
            </Button>
            <Button size="sm" variant="outline" onClick={() => setFicha(fila)}>
              <UserRound />
              Cuenta
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSuscripcion(fila)}>
              <CreditCard />
              Suscripción
            </Button>
            <Button
              size="sm"
              variant={fila.estado === 1 ? 'outline' : 'default'}
              disabled={estado.isPending}
              onClick={() => estado.mutate({ id: fila.id, activa: fila.estado !== 1 })}
            >
              {fila.estado === 1 ? 'Pausar' : 'Activar'}
            </Button>
          </div>
        )}
      />

      <CuentaEmpresaOperador
        empresa={ficha}
        alCerrar={() => setFicha(null)}
        alSuscripcion={(empresa) => {
          setFicha(null)
          setSuscripcion(empresa)
        }}
      />
      <SuscripcionEmpresa empresa={suscripcion} alCerrar={() => setSuscripcion(null)} />
    </div>
  )
}

function EstadoCuentaTexto({ fila }: { fila: EmpresaOperador }) {
  const cuenta = fila.cuenta
  if (!cuenta) return null
  switch (cuenta.estado) {
    case 'prueba':
      return <p className="text-xs text-primary">Prueba · {quedanDias(cuenta.dias_restantes)}</p>
    case 'por_pagar':
      return <p className="text-xs text-amber-700">Por pagar · vence el {fechaSuscripcion(cuenta.gracia_hasta)}</p>
    case 'suspendida':
      return <p className="text-xs font-medium text-rose-700">Suspendida</p>
    case 'cancelada':
      return <p className="text-xs font-medium text-rose-700">Cancelada</p>
    default:
      return (
        <p className={cuenta.renovar === false ? 'text-xs text-amber-700' : 'text-xs text-emerald-700'}>
          {cuenta.periodo_fin
            ? `${cuenta.renovar === false ? 'Termina' : 'Renueva'} el ${fechaSuscripcion(cuenta.periodo_fin)}`
            : 'Al día'}
        </p>
      )
  }
}

function fechaCorta(valor: string | null) {
  if (!valor) {
    return '—'
  }
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) {
    return valor
  }
  return fecha.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
}
