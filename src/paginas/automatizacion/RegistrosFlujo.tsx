import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, LoaderCircle, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { exportarRegistrosFlujo, listarFlujos, listarRegistrosFlujo, type RegistroFlujo } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { avisoError } from '@/lib/avisos'

const POR_PAGINA = 40

function fecha(valor: string) {
  const tiempo = Date.parse(valor.replace(' ', 'T'))
  if (Number.isNaN(tiempo)) return valor
  return new Date(tiempo).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })
}

function descargar(csv: string, nombre: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  URL.revokeObjectURL(url)
}

export function RegistrosFlujo() {
  const [texto, setTexto] = useState('')
  const [flujo, setFlujo] = useState('')
  const [aplicado, setAplicado] = useState({ q: '', flujo: 0 })
  const [pagina, setPagina] = useState(1)
  const [exportando, setExportando] = useState(false)
  const flujos = useQuery({ queryKey: ['flujos'], queryFn: listarFlujos })
  const lista = useQuery({
    queryKey: ['registros-flujo', aplicado, pagina],
    queryFn: () => listarRegistrosFlujo({ flujo: aplicado.flujo || undefined, q: aplicado.q || undefined, pagina }),
  })
  const registros = lista.data?.registros ?? []
  const total = lista.data?.total ?? 0
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))

  function buscar(evento: FormEvent) {
    evento.preventDefault()
    setPagina(1)
    setAplicado({ q: texto.trim(), flujo: Number(flujo) || 0 })
  }

  async function exportar() {
    setExportando(true)
    try {
      const archivo = await exportarRegistrosFlujo({ flujo: aplicado.flujo || undefined, q: aplicado.q || undefined })
      descargar(archivo.csv, archivo.nombre)
    } catch (error) {
      avisoError(error, 'No se pudo exportar')
    } finally {
      setExportando(false)
    }
  }

  return (
    <div className="space-y-6">
      <CabeceraPagina
        titulo="Registros de los flujos"
        descripcion="Queda una copia de lo que respondió el cliente en un flujo y de lo que anotó un asistente de IA. Si después cambias los campos, lo ya guardado se queda con el nombre que tenía."
        acciones={
          <Button variant="outline" onClick={() => void exportar()} disabled={exportando || total === 0}>
            {exportando ? <LoaderCircle className="animate-spin" /> : <Download />}
            Descargar Excel
          </Button>
        }
      />

      <form onSubmit={buscar} className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Cliente, teléfono o un dato"
          className="sm:max-w-xs"
        />
        <select
          value={flujo}
          onChange={(e) => setFlujo(e.target.value)}
          className="h-9 rounded-md border bg-background px-3 text-sm"
          aria-label="Flujo"
        >
          <option value="">Todos los flujos</option>
          {(flujos.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary">
          <Search />
          Buscar
        </Button>
      </form>

      {lista.isPending ? <p className="text-sm text-muted-foreground">Cargando registros…</p> : null}
      {lista.isError ? <p className="text-sm text-rose-700">No se pudieron cargar los registros.</p> : null}

      {!lista.isPending && registros.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Todavía no hay respuestas guardadas. Aparecen cuando un flujo pide un dato o cuando un asistente de IA anota lo que le dijo el cliente.
        </p>
      ) : null}

      {registros.length > 0 ? (
        <div className="space-y-3">
          {registros.map((registro) => (
            <Tarjeta key={registro.id} registro={registro} />
          ))}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              {total} {total === 1 ? 'registro' : 'registros'}
            </span>
            {paginas > 1 ? (
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" disabled={pagina <= 1} onClick={() => setPagina((n) => n - 1)}>
                  Anterior
                </Button>
                <span>
                  {pagina} / {paginas}
                </span>
                <Button type="button" variant="outline" size="sm" disabled={pagina >= paginas} onClick={() => setPagina((n) => n + 1)}>
                  Siguiente
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Tarjeta({ registro }: { registro: RegistroFlujo }) {
  return (
    <article className="superficie space-y-3 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{registro.cliente_nombre || 'Cliente'}</p>
          <p className="text-sm text-muted-foreground">
            {registro.telefono ? `${registro.telefono} · ` : ''}
            {registro.origen === 'asistente' ? 'Asistente' : 'Flujo'} {registro.nombre_flujo || ''} · {fecha(registro.creado)}
          </p>
        </div>
        {registro.id_conversacion ? (
          <Link to={`/chats?c=${registro.id_conversacion}`} className="text-sm font-medium text-emerald-700 underline-offset-2 hover:underline">
            Ver chat
          </Link>
        ) : null}
      </div>
      {registro.paso ? <p className="text-sm text-muted-foreground">{registro.paso}</p> : null}
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {registro.campos.map((campo) => (
          <div key={`${campo.clave}-${campo.etiqueta}`} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{campo.etiqueta}</dt>
            <dd className="truncate text-sm font-medium" title={campo.valor}>
              {campo.valor}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  )
}
