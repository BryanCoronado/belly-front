import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { GraduationCap, PlayCircle } from 'lucide-react'
import { leerTutoriales } from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

function VideoYoutube({ id, titulo }: { id: string; titulo: string }) {
  return (
    <div className="aspect-video w-full overflow-hidden rounded-xl border bg-black shadow-sm">
      <iframe
        className="size-full"
        src={`https://www.youtube.com/embed/${id}?rel=0`}
        title={titulo}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  )
}

export function Tutoriales() {
  const consulta = useQuery({ queryKey: ['tutoriales'], queryFn: leerTutoriales, staleTime: 300_000 })
  const tutoriales = consulta.data ?? []
  const [idActivo, setIdActivo] = useState<number | null>(null)
  const activo = tutoriales.find((t) => t.id === idActivo) ?? tutoriales[0]

  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6">
      <CabeceraPagina
        titulo="Tutoriales"
        descripcion="Videos cortos para aprender a usar Belly. Empieza por el primero y vuelve cuando subamos más."
      />

      {consulta.isPending ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
          <div className="grid content-start gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 rounded-xl" />
            ))}
          </div>
          <Skeleton className="aspect-video w-full rounded-xl" />
        </div>
      ) : !activo ? (
        <div className="superficie flex flex-col items-center gap-2 p-10 text-center">
          <GraduationCap className="size-8 text-muted-foreground" />
          <p className="font-medium">Pronto habrá tutoriales aquí</p>
          <p className="text-sm text-muted-foreground">Estamos preparando videos para ayudarte a sacarle el máximo a Belly.</p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
          <nav className="flex flex-col gap-2" aria-label="Lista de tutoriales">
            {tutoriales.map((tutorial, indice) => {
              const elegido = activo.id === tutorial.id
              return (
                <button
                  key={tutorial.id}
                  type="button"
                  onClick={() => setIdActivo(tutorial.id)}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border px-3 py-3 text-left transition-colors',
                    elegido ? 'border-primary/35 bg-primary/5 ring-1 ring-primary/20' : 'bg-card hover:bg-muted/50',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold tabular-nums',
                      elegido ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {indice + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 font-medium leading-snug">
                      <PlayCircle className="size-4 shrink-0 text-primary" />
                      {tutorial.titulo}
                    </span>
                    {tutorial.descripcion ? (
                      <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{tutorial.descripcion}</span>
                    ) : null}
                  </span>
                </button>
              )
            })}
          </nav>

          <article className="superficie min-w-0 space-y-4 p-4 md:p-5">
            <header>
              <p className="text-xs font-medium text-muted-foreground">
                Video {tutoriales.indexOf(activo) + 1} de {tutoriales.length}
              </p>
              <h2 className="text-lg font-semibold">{activo.titulo}</h2>
              {activo.descripcion ? <p className="mt-1 text-sm text-muted-foreground">{activo.descripcion}</p> : null}
            </header>
            <VideoYoutube key={activo.youtube_id} id={activo.youtube_id} titulo={activo.titulo} />
          </article>
        </div>
      )}
    </div>
  )
}
