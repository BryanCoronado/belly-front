import { useRef, useState, type FormEvent } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Database, Download, FileUp, Inbox, LoaderCircle, Plus, Search, Trash2, X } from 'lucide-react'
import {
  descartarPendienteIa,
  eliminarReferenciaIa,
  guardarReferenciaIa,
  importarReferenciasIa,
  leerPendientesIa,
  leerReferenciasIa,
  registrarPendienteIa,
  type CampoIa,
  type EstadoPendienteIa,
  type PendienteIa,
  type ReferenciaIa,
} from '@/api'
import { ConfirmarAccion } from '@/components/ConfirmarAccion'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { avisoError, avisoExito } from '@/lib/avisos'
import { cn } from '@/lib/utils'
import { CLAVE_IA } from './claves'

const CLAVE_REFERENCIAS = ['ia-referencias']
const CLAVE_PENDIENTES = ['ia-pendientes']

const ESTADOS: Record<EstadoPendienteIa, string> = { pendiente: 'Por registrar', registrado: 'Registrados', descartado: 'Descartados' }

/** CSV con «;» y BOM: Excel en español lo abre en columnas y con tildes. */
function descargarCsv(nombre: string, filas: string[][]) {
  const texto = filas.map((fila) => fila.map((celda) => `"${celda.replaceAll('"', '""')}"`).join(';')).join('\r\n')
  const enlace = document.createElement('a')
  enlace.href = URL.createObjectURL(new Blob(['\uFEFF' + texto], { type: 'text/csv;charset=utf-8' }))
  enlace.download = nombre
  enlace.click()
  URL.revokeObjectURL(enlace.href)
}

const etiquetaDe = (campos: CampoIa[], clave: string) => campos.find((c) => c.clave === clave)?.etiqueta ?? clave.charAt(0).toUpperCase() + clave.slice(1).replaceAll('_', ' ')

function Datos({ datos, campos }: { datos: Record<string, string>; campos: CampoIa[] }) {
  const entradas = Object.entries(datos)
  if (!entradas.length) return <span className="text-muted-foreground">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {entradas.map(([clave, valor]) => (
        <span key={clave} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs">
          <span className="text-muted-foreground">{etiquetaDe(campos, clave)}:</span> {valor}
        </span>
      ))}
    </div>
  )
}

/** Base con la que el asistente identifica al cliente (placa → vehículo…) y lo que encontró sin registrar. */
export function BaseReferencias({ campos, pendientes }: { campos: CampoIa[]; pendientes: number }) {
  const [pestana, setPestana] = useState<'pendientes' | 'base'>(pendientes > 0 ? 'pendientes' : 'base')
  const identificadores = campos.filter((c) => c.tipo === 'identificador')

  if (!identificadores.length) {
    return null
  }

  return (
    <section className="superficie min-w-0">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <div className="mr-auto">
          <h2 className="font-semibold">Datos para identificar</h2>
          <p className="text-xs text-muted-foreground">Lo que el asistente busca con {identificadores.map((c) => c.etiqueta).join(', ')}.</p>
        </div>
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {(
            [
              { id: 'pendientes', titulo: 'Por registrar', icono: Inbox, total: pendientes },
              { id: 'base', titulo: 'Base de referencias', icono: Database, total: null },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPestana(item.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                pestana === item.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <item.icono className="size-4" />
              {item.titulo}
              {item.total ? <span className="rounded-full bg-amber-100 px-1.5 text-xs text-amber-800 tabular-nums">{item.total}</span> : null}
            </button>
          ))}
        </div>
      </div>
      <div className="p-4">{pestana === 'pendientes' ? <Pendientes campos={campos} /> : <Base campos={campos} />}</div>
    </section>
  )
}

function Pendientes({ campos }: { campos: CampoIa[] }) {
  const cliente = useQueryClient()
  const [estado, setEstado] = useState<EstadoPendienteIa>('pendiente')
  const [registrando, setRegistrando] = useState<PendienteIa | null>(null)
  const lista = useQuery({ queryKey: [...CLAVE_PENDIENTES, estado], queryFn: () => leerPendientesIa(estado) })

  const refrescar = () => {
    void cliente.invalidateQueries({ queryKey: CLAVE_PENDIENTES })
    void cliente.invalidateQueries({ queryKey: CLAVE_REFERENCIAS })
    void cliente.invalidateQueries({ queryKey: CLAVE_IA })
  }

  const descartar = useMutation({
    mutationFn: (id: number) => descartarPendienteIa(id),
    onSuccess: () => {
      refrescar()
      avisoExito('Descartado')
    },
    onError: (error) => avisoError(error, 'No se pudo descartar'),
  })

  const exportar = () => {
    const filas = lista.data ?? []
    const claves = [...new Set(filas.flatMap((p) => Object.keys(p.datos)))]
    descargarCsv(`por-registrar-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Fecha', 'WhatsApp', 'Cliente', 'Dato', 'Valor', ...claves.map((c) => etiquetaDe(campos, c)), 'Buscaba'],
      ...filas.map((p) => [p.fecha, p.telefono ?? '', p.cliente ?? '', etiquetaDe(campos, p.campo), p.valor, ...claves.map((c) => p.datos[c] ?? ''), p.busca ?? '']),
    ])
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          {(Object.keys(ESTADOS) as EstadoPendienteIa[]).map((e) => (
            <Button key={e} type="button" size="sm" variant={estado === e ? 'default' : 'outline'} onClick={() => setEstado(e)}>
              {ESTADOS[e]}
            </Button>
          ))}
        </div>
        <Button type="button" size="sm" variant="outline" className="ml-auto" onClick={exportar} disabled={!lista.data?.length}>
          <Download />
          Descargar Excel (CSV)
        </Button>
      </div>

      {lista.isLoading ? (
        <Skeleton className="h-32 w-full rounded-lg" />
      ) : !lista.data?.length ? (
        <p className="rounded-lg bg-zinc-50 p-6 text-center text-sm text-muted-foreground">
          {estado === 'pendiente' ? 'Nada por registrar. Cuando un cliente dé un dato que no está en tu base, aparecerá aquí.' : 'No hay nada en esta lista.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Fecha</th>
                <th className="px-3 py-2 font-medium">Cliente</th>
                <th className="px-3 py-2 font-medium">Dato</th>
                <th className="px-3 py-2 font-medium">Lo que dio</th>
                <th className="px-3 py-2 font-medium">Buscaba</th>
                {estado === 'pendiente' ? <th className="px-3 py-2" /> : null}
              </tr>
            </thead>
            <tbody className="divide-y">
              {lista.data.map((p) => (
                <tr key={p.id} className="align-top">
                  <td className="px-3 py-2 whitespace-nowrap tabular-nums">{p.fecha.slice(0, 16)}</td>
                  <td className="px-3 py-2">
                    <span className="block font-medium">{p.cliente ?? 'Sin nombre'}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{p.telefono ?? '—'}</span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className="text-xs text-muted-foreground">{etiquetaDe(campos, p.campo)}</span>
                    <span className="block font-mono font-medium">{p.valor}</span>
                  </td>
                  <td className="px-3 py-2">
                    <Datos datos={Object.fromEntries(Object.entries(p.datos).filter(([c]) => c !== p.campo))} campos={campos} />
                  </td>
                  <td className="px-3 py-2">{p.busca ?? <span className="text-muted-foreground">—</span>}</td>
                  {estado === 'pendiente' ? (
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button type="button" size="sm" onClick={() => setRegistrando(p)}>
                          <Check />
                          Registrar
                        </Button>
                        <Button type="button" size="icon" variant="ghost" aria-label="Descartar" title="Descartar" disabled={descartar.isPending} onClick={() => descartar.mutate(p.id)}>
                          <X />
                        </Button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={registrando !== null} onOpenChange={(abierto) => !abierto && setRegistrando(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Registrar en la base</DialogTitle>
            <DialogDescription>Completa o corrige los datos. La próxima vez el asistente lo reconocerá.</DialogDescription>
          </DialogHeader>
          {registrando ? (
            <FormularioDatos
              campos={campos}
              inicial={{ ...registrando.datos, [registrando.campo]: registrando.valor }}
              fijo={registrando.campo}
              etiqueta="Registrar"
              alGuardar={async (datos) => {
                await registrarPendienteIa(registrando.id, datos)
                refrescar()
                avisoExito('Registrado en la base')
                setRegistrando(null)
              }}
              alCerrar={() => setRegistrando(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Base({ campos }: { campos: CampoIa[] }) {
  const cliente = useQueryClient()
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  const [agregando, setAgregando] = useState(false)
  const [borrar, setBorrar] = useState<ReferenciaIa | null>(null)
  const [importando, setImportando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)
  const lista = useQuery({ queryKey: [...CLAVE_REFERENCIAS, busqueda, pagina], queryFn: () => leerReferenciasIa(busqueda, pagina), placeholderData: keepPreviousData })
  const identificadores = campos.filter((c) => c.tipo === 'identificador')

  const eliminar = useMutation({
    mutationFn: (id: number) => eliminarReferenciaIa(id),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: CLAVE_REFERENCIAS })
      setBorrar(null)
      avisoExito('Eliminado')
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar'),
  })

  const importar = async (archivo: File | undefined) => {
    if (entrada.current) entrada.current.value = ''
    if (!archivo) return
    setImportando(true)
    try {
      const r = await importarReferenciasIa(await archivo.text())
      void cliente.invalidateQueries({ queryKey: CLAVE_REFERENCIAS })
      const resumen = `${r.nuevos} nuevos, ${r.actualizados} actualizados${r.errores ? `, ${r.errores} con errores` : ''}.`
      if (r.errores) {
        avisoError(new Error(r.detalle_errores.join(' ')), `Importado: ${resumen}`)
      } else {
        avisoExito('Importado', resumen)
      }
    } catch (error) {
      avisoError(error, 'No se pudo importar')
    } finally {
      setImportando(false)
    }
  }

  const total = lista.data?.total ?? 0
  const paginas = Math.max(1, Math.ceil(total / (lista.data?.por_pagina ?? 50)))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value)
              setPagina(1)
            }}
            placeholder="Buscar por placa, VIN, modelo…"
            className="h-9 pl-8"
          />
        </div>
        <input ref={entrada} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => void importar(e.target.files?.[0])} />
        <Button type="button" size="sm" variant="outline" onClick={() => descargarCsv('plantilla-base.csv', [campos.map((c) => c.etiqueta)])}>
          <Download />
          Plantilla
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => entrada.current?.click()} disabled={importando}>
          {importando ? <LoaderCircle className="animate-spin" /> : <FileUp />}
          Importar CSV
        </Button>
        <Button type="button" size="sm" onClick={() => setAgregando(true)}>
          <Plus />
          Agregar
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Desde Excel: «Guardar como» CSV. La primera fila son los títulos ({campos.map((c) => c.etiqueta).join(', ')}); cada {identificadores.map((c) => c.etiqueta).join(' o ')} de una fila queda
        con los demás datos de esa fila.
      </p>

      {lista.isLoading ? (
        <Skeleton className="h-32 w-full rounded-lg" />
      ) : !lista.data?.filas.length ? (
        <p className="rounded-lg bg-zinc-50 p-6 text-center text-sm text-muted-foreground">{busqueda ? 'Nada coincide con tu búsqueda.' : 'Tu base está vacía. Importa tu Excel o agrega registros.'}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Dato</th>
                <th className="px-3 py-2 font-medium">Datos</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {lista.data.filas.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className="text-xs text-muted-foreground">{etiquetaDe(campos, r.campo)}</span>
                    <span className="block font-mono font-medium">{r.valor}</span>
                  </td>
                  <td className="px-3 py-2">
                    <Datos datos={r.datos} campos={campos} />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button type="button" size="icon" variant="ghost" aria-label="Eliminar" className="text-muted-foreground" onClick={() => setBorrar(r)}>
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > 0 ? (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{total} registros</span>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
              Anterior
            </Button>
            <span className="tabular-nums">
              {pagina} / {paginas}
            </span>
            <Button type="button" size="sm" variant="outline" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>
              Siguiente
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog open={agregando} onOpenChange={setAgregando}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Agregar a la base</DialogTitle>
            <DialogDescription>Llena al menos {identificadores.map((c) => c.etiqueta).join(' o ')}.</DialogDescription>
          </DialogHeader>
          {agregando ? (
            <FormularioDatos
              campos={campos}
              inicial={{}}
              etiqueta="Guardar"
              alGuardar={async (datos) => {
                const llenos = identificadores.filter((c) => datos[c.clave]?.trim())
                if (!llenos.length) throw new Error(`Escribe ${identificadores.map((c) => c.etiqueta).join(' o ')}.`)
                for (const campo of llenos) {
                  await guardarReferenciaIa({ campo: campo.clave, valor: datos[campo.clave], datos })
                }
                void cliente.invalidateQueries({ queryKey: CLAVE_REFERENCIAS })
                avisoExito('Guardado')
                setAgregando(false)
              }}
              alCerrar={() => setAgregando(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmarAccion
        abierto={borrar !== null}
        titulo="¿Eliminar este registro?"
        texto={borrar ? `${etiquetaDe(campos, borrar.campo)} ${borrar.valor} dejará de reconocerse.` : ''}
        etiqueta="Eliminar"
        cargando={eliminar.isPending}
        alCerrar={() => setBorrar(null)}
        alConfirmar={() => borrar && eliminar.mutate(borrar.id)}
      />
    </div>
  )
}

function FormularioDatos({
  campos,
  inicial,
  fijo,
  etiqueta,
  alGuardar,
  alCerrar,
}: {
  campos: CampoIa[]
  inicial: Record<string, string>
  fijo?: string
  etiqueta: string
  alGuardar: (datos: Record<string, string>) => Promise<void>
  alCerrar: () => void
}) {
  const [datos, setDatos] = useState<Record<string, string>>(inicial)
  const [guardando, setGuardando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    try {
      await alGuardar(Object.fromEntries(Object.entries(datos).filter(([, v]) => v.trim() !== '')))
    } catch (error) {
      avisoError(error, 'No se pudo guardar')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="grid gap-4" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        {campos.map((campo) => (
          <div key={campo.clave} className="grid gap-1.5">
            <Label htmlFor={`dato-${campo.clave}`}>{campo.etiqueta}</Label>
            <Input
              id={`dato-${campo.clave}`}
              value={datos[campo.clave] ?? ''}
              disabled={campo.clave === fijo}
              maxLength={120}
              onChange={(e) => setDatos({ ...datos, [campo.clave]: e.target.value })}
              className={cn('h-9', campo.tipo === 'identificador' && 'font-mono uppercase')}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={alCerrar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardando}>
          {guardando ? <LoaderCircle className="animate-spin" /> : null}
          {etiqueta}
        </Button>
      </div>
    </form>
  )
}
