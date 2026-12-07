import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Bot, Camera, Hand, ListChecks, LoaderCircle, RotateCcw, SendHorizontal } from 'lucide-react'
import { probarAgenteIa, type ContextoIa, type LineaCharla, type ResumenAtencionIa } from '@/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { avisoError } from '@/lib/avisos'
import { cn } from '@/lib/utils'
import { LIMITES } from './claves'
import { TarjetaResumenIa } from './TarjetaResumenIa'

type Linea =
  | (LineaCharla & { vista?: string })
  | { rol: 'foto'; url: string; texto: string }
  | { rol: 'aviso'; texto: string }
  | { rol: 'nota'; textos: string[] }
  | { rol: 'resumen'; resumen: ResumenAtencionIa }

const LADO_MAXIMO = 1600

/** La foto se achica antes de enviarla: se lee igual de bien y cuesta menos. */
function achicarFoto(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const imagen = new Image()
    imagen.onload = () => {
      const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height))
      const lienzo = document.createElement('canvas')
      lienzo.width = Math.round(imagen.width * escala)
      lienzo.height = Math.round(imagen.height * escala)
      lienzo.getContext('2d')?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
      URL.revokeObjectURL(imagen.src)
      resolver(lienzo.toDataURL('image/jpeg', 0.85))
    }
    imagen.onerror = () => rechazar(new Error('No se pudo abrir la foto.'))
    imagen.src = URL.createObjectURL(archivo)
  })
}

const esCharla = (l: Linea): l is LineaCharla & { vista?: string } => l.rol === 'cliente' || l.rol === 'asistente'

export function ChatPrueba({ idAgente, conectada, nombre }: { idAgente: number; conectada: boolean; nombre: string }) {
  const [lineas, setLineas] = useState<Linea[]>([])
  const [contexto, setContexto] = useState<ContextoIa | null>(null)
  const [texto, setTexto] = useState('')
  const [verPasos, setVerPasos] = useState(true)
  const fondo = useRef<HTMLDivElement>(null)
  const entradaFoto = useRef<HTMLInputElement>(null)

  const enviar = useMutation({
    mutationFn: (charla: LineaCharla[]) => probarAgenteIa(idAgente, charla, contexto),
    onSuccess: (r, charla) => {
      const nuevas = new Set(charla.filter((l) => l.imagen && l.foto_id).map((l) => l.foto_id))
      setContexto(r.contexto)
      setLineas((actual) => [
        ...actual,
        ...Object.entries(r.lecturas)
          .filter(([id, lectura]) => nuevas.has(id) && lectura.includes('foto'))
          .map(([, lectura]) => ({ rol: 'aviso' as const, texto: lectura.replace(/^\[|\]$/g, '') })),
        ...(r.registro.length ? [{ rol: 'nota' as const, textos: r.registro }] : []),
        ...r.fotos.map((f) => ({ rol: 'foto' as const, url: f.url, texto: f.texto })),
        ...(r.respuesta ? [{ rol: 'asistente' as const, texto: r.respuesta }] : []),
        ...(r.traspaso ? [{ rol: 'aviso' as const, texto: `Aquí pasaría el chat a una persona: ${r.traspaso.toLowerCase()}.` }] : []),
        ...(r.resumen ? [{ rol: 'resumen' as const, resumen: r.resumen }] : []),
      ])
    },
    onError: (error) => setLineas((actual) => [...actual, { rol: 'aviso', texto: error instanceof Error ? error.message : 'No respondió. Intenta de nuevo.' }]),
  })

  useEffect(() => {
    fondo.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [lineas, enviar.isPending])

  const mandarLineas = (nuevas: Linea[]) => {
    setLineas(nuevas)
    const charla: LineaCharla[] = nuevas.filter(esCharla).map((l) => ({ rol: l.rol, texto: l.texto, foto_id: l.foto_id, imagen: l.imagen }))
    enviar.mutate(charla.slice(-LIMITES.lineasPrueba))
  }

  /** La imagen solo viaja en el mensaje nuevo; en los siguientes basta su id (el servidor ya guardó lo que leyó). */
  const sinImagenes = (lista: Linea[]): Linea[] => lista.map((l) => (esCharla(l) && l.imagen ? { ...l, imagen: undefined } : l))

  const mandar = (e: FormEvent) => {
    e.preventDefault()
    const limpio = texto.trim()
    if (!limpio || enviar.isPending) return
    setTexto('')
    mandarLineas([...sinImagenes(lineas), { rol: 'cliente', texto: limpio }])
  }

  const elegirFoto = async (archivo: File | undefined) => {
    if (entradaFoto.current) entradaFoto.current.value = ''
    if (!archivo || enviar.isPending) return
    try {
      const imagen = await achicarFoto(archivo)
      const leyenda = texto.trim()
      setTexto('')
      mandarLineas([...sinImagenes(lineas), { rol: 'cliente', texto: leyenda, foto_id: String(Date.now()), imagen, vista: imagen }])
    } catch (error) {
      avisoError(error, 'No se pudo usar la foto')
    }
  }

  const reiniciar = () => {
    setLineas([])
    setContexto(null)
  }

  return (
    <div className="flex h-[36rem] flex-col overflow-hidden rounded-xl border">
      <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-2">
        <Bot className="size-4 text-zinc-500" />
        <p className="flex-1 truncate text-sm font-medium">Escríbele como si fueras un cliente</p>
        <Button variant="ghost" size="sm" onClick={() => setVerPasos(!verPasos)} aria-pressed={verPasos} title="Ver lo que hizo en cada mensaje">
          <ListChecks />
          {verPasos ? 'Ocultar pasos' : 'Ver pasos'}
        </Button>
        <Button variant="ghost" size="sm" onClick={reiniciar} disabled={!lineas.length || enviar.isPending}>
          <RotateCcw />
          Empezar de nuevo
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#efeae2] p-3 dark:bg-zinc-900">
        {!conectada ? (
          <p className="mx-auto max-w-sm rounded-lg bg-amber-50 p-3 text-center text-sm text-amber-800">Primero conecta tu cuenta de OpenAI arriba para poder probarlo.</p>
        ) : null}
        {conectada && !lineas.length ? (
          <p className="mx-auto max-w-sm rounded-lg bg-white/80 p-3 text-center text-sm text-muted-foreground dark:bg-zinc-800">
            Prueba preguntas reales: «¿Hacen envíos?», «¿Cuánto cuesta…?», «Quiero hablar con alguien». También puedes enviar una foto. Nada de esto se envía por WhatsApp ni se guarda.
          </p>
        ) : null}
        {lineas.map((linea, i) => {
          if (linea.rol === 'aviso') {
            return (
              <p key={i} className="mx-auto flex max-w-md items-center gap-2 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800">
                <Hand className="size-3.5 shrink-0" />
                {linea.texto}
              </p>
            )
          }
          if (linea.rol === 'nota') {
            return verPasos ? (
              <ul key={i} className="mx-auto max-w-md space-y-0.5 rounded-lg bg-zinc-800/80 px-3 py-2 text-[11px] text-zinc-100">
                {linea.textos.map((t, j) => (
                  <li key={j}>· {t}</li>
                ))}
              </ul>
            ) : null
          }
          if (linea.rol === 'resumen') {
            return (
              <div key={i} className="mx-auto max-w-md">
                <TarjetaResumenIa resumen={linea.resumen} />
              </div>
            )
          }
          if (linea.rol === 'foto') {
            return (
              <div key={i} className="flex justify-start">
                <figure className="max-w-[70%] overflow-hidden rounded-lg bg-white shadow-sm">
                  <img src={linea.url} alt={linea.texto} className="max-h-56 w-full bg-zinc-100 object-contain" />
                  <figcaption className="px-3 py-1.5 text-xs text-zinc-700">{linea.texto}</figcaption>
                </figure>
              </div>
            )
          }
          return (
            <div key={i} className={cn('flex', linea.rol === 'cliente' ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[80%] overflow-hidden rounded-lg text-sm whitespace-pre-line shadow-sm',
                  linea.rol === 'cliente' ? 'bg-[#d9fdd3] text-zinc-900' : 'bg-white text-zinc-900',
                )}
              >
                {linea.vista ? <img src={linea.vista} alt="Foto enviada" className="max-h-56 w-full object-contain" /> : null}
                {linea.texto || linea.rol === 'asistente' ? (
                  <p className="px-3 py-2">
                    {linea.rol === 'asistente' ? <span className="mb-0.5 block text-[11px] font-semibold text-zinc-600">{nombre}</span> : null}
                    {linea.texto}
                  </p>
                ) : null}
              </div>
            </div>
          )
        })}
        {enviar.isPending ? (
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <LoaderCircle className="size-3.5 animate-spin" />
            {nombre} está escribiendo…
          </p>
        ) : null}
        <div ref={fondo} />
      </div>

      <form onSubmit={mandar} className="flex gap-2 border-t p-2">
        <input ref={entradaFoto} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void elegirFoto(e.target.files?.[0])} />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-10"
          disabled={!conectada || enviar.isPending}
          onClick={() => entradaFoto.current?.click()}
          aria-label="Enviar una foto"
          title="Enviar una foto (lo que escribas va como texto de la foto)"
        >
          <Camera />
        </Button>
        <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe un mensaje" maxLength={LIMITES.mensajePrueba} disabled={!conectada} className="h-10" />
        <Button type="submit" size="icon" className="size-10" disabled={!conectada || !texto.trim() || enviar.isPending} aria-label="Enviar">
          <SendHorizontal />
        </Button>
      </form>
    </div>
  )
}
