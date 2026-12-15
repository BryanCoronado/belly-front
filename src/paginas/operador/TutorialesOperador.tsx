import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ExternalLink, GraduationCap, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  eliminarTutorial,
  guardarTutorial,
  listarTutorialesOperador,
  ordenarTutoriales,
  type TutorialBelly,
  type TutorialEdicion,
} from '@/api'
import { CabeceraPagina } from '@/components/CabeceraPagina'
import { Campo } from '@/components/Campo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { avisoError, avisoExito } from '@/lib/avisos'
import { enlaceYoutube, idDeYoutube, miniaturaYoutube } from '@/lib/tutoriales'
import { cn } from '@/lib/utils'

const CLAVE = ['operador-tutoriales']
const VACIO: TutorialEdicion = { titulo: '', descripcion: '', enlace: '', activo: true }

export function TutorialesOperador() {
  const cliente = useQueryClient()
  const consulta = useQuery({ queryKey: CLAVE, queryFn: listarTutorialesOperador })
  const lista = consulta.data ?? []
  const [arrastrando, setArrastrando] = useState<number | null>(null)
  const [edicion, setEdicion] = useState<(TutorialEdicion & { id?: number }) | null>(null)
  const [borrando, setBorrando] = useState<TutorialBelly | null>(null)

  const refrescar = () => {
    void cliente.invalidateQueries({ queryKey: CLAVE })
    void cliente.invalidateQueries({ queryKey: ['tutoriales'] })
  }

  const guardar = useMutation({
    mutationFn: () => {
      const { id, ...cuerpo } = edicion ?? { ...VACIO }
      return guardarTutorial(cuerpo, id)
    },
    onSuccess: () => {
      avisoExito(edicion?.id ? 'Tutorial actualizado' : 'Tutorial agregado al final de la lista')
      setEdicion(null)
      refrescar()
    },
    onError: (error) => avisoError(error, 'No se pudo guardar'),
  })

  const ordenar = useMutation({
    mutationFn: ordenarTutoriales,
    onSuccess: (filas) => {
      cliente.setQueryData(CLAVE, filas)
      void cliente.invalidateQueries({ queryKey: ['tutoriales'] })
    },
    onError: (error) => {
      avisoError(error, 'No se pudo cambiar el orden')
      refrescar()
    },
  })

  const borrar = useMutation({
    mutationFn: (id: number) => eliminarTutorial(id),
    onSuccess: () => {
      avisoExito('Tutorial eliminado')
      setBorrando(null)
      refrescar()
    },
    onError: (error) => avisoError(error, 'No se pudo eliminar'),
  })

  const alternar = useMutation({
    mutationFn: (tutorial: TutorialBelly) =>
      guardarTutorial(
        { titulo: tutorial.titulo, descripcion: tutorial.descripcion, enlace: tutorial.youtube_id, activo: !tutorial.activo },
        tutorial.id,
      ),
    onSuccess: refrescar,
    onError: (error) => avisoError(error, 'No se pudo cambiar'),
  })

  const mover = (desde: number, hasta: number) => {
    if (hasta < 0 || hasta >= lista.length || desde === hasta) {
      return
    }
    const nueva = [...lista]
    const [item] = nueva.splice(desde, 1)
    nueva.splice(hasta, 0, item)
    cliente.setQueryData(CLAVE, nueva)
    ordenar.mutate(nueva.map((t) => t.id))
  }

  const idVista = edicion ? idDeYoutube(edicion.enlace) : null
  const publicados = lista.filter((t) => t.activo).length

  return (
    <div className="space-y-6">
      <CabeceraPagina
        titulo="Tutoriales"
        descripcion="Los videos que ven todas las empresas en la sección Tutoriales, en este mismo orden. Arrastra para reordenar."
        acciones={
          <Button onClick={() => setEdicion({ ...VACIO })}>
            <Plus />
            Nuevo tutorial
          </Button>
        }
      />

      <p className="text-sm text-muted-foreground">
        {publicados} publicado{publicados === 1 ? '' : 's'} de {lista.length}.
      </p>

      {consulta.isPending ? (
        <p className="text-sm text-muted-foreground">Cargando tutoriales…</p>
      ) : lista.length === 0 ? (
        <div className="superficie flex flex-col items-center gap-2 p-10 text-center">
          <GraduationCap className="size-8 text-muted-foreground" />
          <p className="font-medium">Aún no hay tutoriales</p>
          <p className="text-sm text-muted-foreground">Pega el enlace de un video de YouTube para publicar el primero.</p>
        </div>
      ) : (
        <ol className="grid gap-2">
          {lista.map((tutorial, indice) => (
            <li
              key={tutorial.id}
              draggable
              onDragStart={() => setArrastrando(indice)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (arrastrando !== null) {
                  mover(arrastrando, indice)
                }
                setArrastrando(null)
              }}
              onDragEnd={() => setArrastrando(null)}
              className={cn(
                'superficie flex items-center gap-3 p-3 transition-opacity',
                arrastrando === indice && 'opacity-50',
                !tutorial.activo && 'bg-muted/40',
              )}
            >
              <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" />
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold tabular-nums text-primary">
                {indice + 1}
              </span>
              <img
                src={miniaturaYoutube(tutorial.youtube_id)}
                alt=""
                className="hidden h-14 w-24 shrink-0 rounded-md object-cover sm:block"
                loading="lazy"
              />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-medium leading-5">
                  <span className="truncate">{tutorial.titulo}</span>
                  {!tutorial.activo ? <Badge variant="outline">Oculto</Badge> : null}
                </p>
                <p className="line-clamp-1 text-xs text-muted-foreground">{tutorial.descripcion || 'Sin descripción'}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button size="icon" variant="ghost" aria-label="Subir" disabled={indice === 0 || ordenar.isPending} onClick={() => mover(indice, indice - 1)}>
                  <ArrowUp />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Bajar"
                  disabled={indice === lista.length - 1 || ordenar.isPending}
                  onClick={() => mover(indice, indice + 1)}
                >
                  <ArrowDown />
                </Button>
                <Switch
                  checked={tutorial.activo}
                  disabled={alternar.isPending}
                  onCheckedChange={() => alternar.mutate(tutorial)}
                  aria-label={tutorial.activo ? 'Ocultar' : 'Publicar'}
                  title={tutorial.activo ? 'Publicado' : 'Oculto'}
                />
                <a
                  href={enlaceYoutube(tutorial.youtube_id)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Abrir en YouTube"
                  className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                >
                  <ExternalLink className="size-4" />
                </a>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Editar"
                  onClick={() =>
                    setEdicion({
                      id: tutorial.id,
                      titulo: tutorial.titulo,
                      descripcion: tutorial.descripcion,
                      enlace: enlaceYoutube(tutorial.youtube_id),
                      activo: tutorial.activo,
                    })
                  }
                >
                  <Pencil />
                </Button>
                <Button size="icon" variant="ghost" aria-label="Eliminar" onClick={() => setBorrando(tutorial)}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <Dialog open={edicion !== null} onOpenChange={(abierto) => !abierto && setEdicion(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{edicion?.id ? 'Editar tutorial' : 'Nuevo tutorial'}</DialogTitle>
            <DialogDescription>Los nuevos se agregan al final. Luego puedes moverlos a la posición que quieras.</DialogDescription>
          </DialogHeader>
          {edicion ? (
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                guardar.mutate()
              }}
            >
              <Campo
                etiqueta="Enlace de YouTube"
                value={edicion.enlace}
                onChange={(e) => setEdicion({ ...edicion, enlace: e.target.value })}
                placeholder="https://www.youtube.com/watch?v=..."
                required
                autoFocus
              />
              {edicion.enlace.trim() !== '' && idVista === null ? (
                <p className="text-xs text-rose-600">Ese enlace no es de un video de YouTube.</p>
              ) : null}
              {idVista ? (
                <div className="aspect-video w-full overflow-hidden rounded-lg border bg-black">
                  <iframe
                    className="size-full"
                    src={`https://www.youtube.com/embed/${idVista}?rel=0`}
                    title="Vista previa"
                    allow="encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : null}
              <Campo
                etiqueta="Título"
                value={edicion.titulo}
                onChange={(e) => setEdicion({ ...edicion, titulo: e.target.value })}
                maxLength={150}
                required
              />
              <Campo
                etiqueta="Descripción"
                opcional
                value={edicion.descripcion}
                onChange={(e) => setEdicion({ ...edicion, descripcion: e.target.value })}
                maxLength={500}
              />
              <label className="flex items-center justify-between gap-3 text-sm">
                Publicado en Tutoriales
                <Switch checked={edicion.activo} onCheckedChange={(v) => setEdicion({ ...edicion, activo: v })} />
              </label>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEdicion(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={guardar.isPending || idVista === null || edicion.titulo.trim().length < 3}>
                  Guardar
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={borrando !== null} onOpenChange={(abierto) => !abierto && setBorrando(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>¿Eliminar este tutorial?</DialogTitle>
            <DialogDescription>«{borrando?.titulo}» deja de verse en todas las empresas. El video sigue en YouTube.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBorrando(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={borrar.isPending} onClick={() => borrando && borrar.mutate(borrando.id)}>
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
