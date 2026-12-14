import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, ExternalLink, KeyRound, LoaderCircle, Trash2 } from 'lucide-react'
import { conectarOpenAi, desconectarOpenAi, eliminarLlaveIa, type ConexionIa, type LlaveIa } from '@/api'
import { ConfirmarAccion } from '@/components/ConfirmarAccion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { avisoError, avisoExito } from '@/lib/avisos'
import { CLAVE_IA, PATRON_LLAVE } from './claves'

export function ConexionOpenAi({ conexion, llaves }: { conexion: ConexionIa; llaves: LlaveIa[] }) {
  const cliente = useQueryClient()
  const [agregando, setAgregando] = useState(llaves.length === 0)
  const [quitarTodas, setQuitarTodas] = useState(false)
  const [borrarId, setBorrarId] = useState<number | null>(null)
  const [nombre, setNombre] = useState('')
  const [llave, setLlave] = useState('')
  const limpia = llave.replace(/\s+/g, '')
  const errorLlave = !limpia ? null : !limpia.startsWith('sk-') ? 'La llave debe empezar con «sk-».' : !PATRON_LLAVE.test(limpia) ? 'La llave parece incompleta. Cópiala de nuevo completa.' : null

  const refrescar = () => {
    void cliente.invalidateQueries({ queryKey: CLAVE_IA })
    void cliente.invalidateQueries({ queryKey: ['reparto'] })
  }

  const conectar = useMutation({
    mutationFn: () => conectarOpenAi(limpia, nombre.trim() || undefined),
    onSuccess: () => {
      avisoExito('Llave guardada', 'Ya puedes asignarla a un asistente.')
      setLlave('')
      setNombre('')
      setAgregando(false)
      refrescar()
    },
    onError: (error) => avisoError(error, 'No se pudo conectar'),
  })

  const quitar = useMutation({
    mutationFn: (id: number) => eliminarLlaveIa(id),
    onSuccess: () => {
      avisoExito('Llave eliminada')
      setBorrarId(null)
      refrescar()
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar la llave'),
  })

  const desconectar = useMutation({
    mutationFn: desconectarOpenAi,
    onSuccess: () => {
      avisoExito('Todas las llaves se quitaron')
      setQuitarTodas(false)
      setAgregando(true)
      refrescar()
    },
    onError: (error) => avisoError(error, 'No se pudo desconectar'),
  })

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (limpia && !errorLlave) conectar.mutate()
  }

  return (
    <section className="superficie p-4 md:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">
          <KeyRound className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-semibold">Llaves de OpenAI</h2>
          <p className="text-sm text-muted-foreground">
            Puedes guardar varias. Cada asistente usa la misma o una distinta. El consumo lo cobra OpenAI, no Belly.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {!agregando ? (
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setAgregando(true)}>
              Agregar llave
            </Button>
          ) : null}
          {conexion.conectada ? (
            <Button variant="outline" className="w-full text-rose-600 hover:text-rose-700 sm:w-auto" onClick={() => setQuitarTodas(true)}>
              Quitar todas
            </Button>
          ) : null}
        </div>
      </div>

      {llaves.length ? (
        <ul className="mt-4 grid gap-2">
          {llaves.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-lg border px-3 py-2">
              <CircleCheck className="size-4 shrink-0 text-emerald-600" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{item.nombre}</span>
                <span className="font-mono text-xs text-muted-foreground">{item.pista}</span>
              </span>
              <Button type="button" variant="ghost" size="icon" className="text-rose-600" aria-label={`Eliminar ${item.nombre}`} onClick={() => setBorrarId(item.id)}>
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Todavía no hay ninguna llave.</p>
      )}

      {agregando ? (
        <form onSubmit={enviar} className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2 lg:gap-8">
          <ol className="space-y-1.5 text-sm text-muted-foreground">
            <li>
              1. Entra a{' '}
              <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-zinc-800 underline underline-offset-2">
                platform.openai.com/api-keys <ExternalLink className="size-3" />
              </a>
            </li>
            <li>2. Crea una llave y cópiala. Empieza con sk-.</li>
            <li>3. Ponle un nombre (por ejemplo «Ventas» o «Soporte») y pégala aquí.</li>
          </ol>
          <div className="grid min-w-0 content-start gap-2">
            <Label htmlFor="nombre-llave">Nombre de la llave</Label>
            <Input id="nombre-llave" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Principal" maxLength={40} />
            <Label htmlFor="llave-openai">Llave de OpenAI</Label>
            <Input
              id="llave-openai"
              type="password"
              autoComplete="off"
              value={llave}
              onChange={(e) => setLlave(e.target.value)}
              placeholder="sk-…"
              className="h-10 font-mono"
              maxLength={400}
              spellCheck={false}
              required
            />
            {errorLlave ? <p className="text-xs text-rose-600">{errorLlave}</p> : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={conectar.isPending || !limpia || errorLlave !== null}>
                {conectar.isPending ? <LoaderCircle className="animate-spin" /> : null}
                Guardar llave
              </Button>
              {llaves.length ? (
                <Button type="button" variant="ghost" onClick={() => setAgregando(false)}>
                  Cancelar
                </Button>
              ) : null}
            </div>
          </div>
        </form>
      ) : null}

      <ConfirmarAccion
        abierto={borrarId !== null}
        titulo="¿Eliminar esta llave?"
        texto="Los asistentes que la usaban pasarán a la primera llave que quede. Si no queda ninguna, dejan de responder."
        etiqueta="Eliminar llave"
        cargando={quitar.isPending}
        alCerrar={() => setBorrarId(null)}
        alConfirmar={() => borrarId !== null && quitar.mutate(borrarId)}
      />
      <ConfirmarAccion
        abierto={quitarTodas}
        titulo="¿Quitar todas las llaves?"
        texto="Ningún asistente podrá responder hasta que conectes otra."
        etiqueta="Quitar todas"
        cargando={desconectar.isPending}
        alCerrar={() => setQuitarTodas(false)}
        alConfirmar={() => desconectar.mutate()}
      />
    </section>
  )
}
