export type TutorialBelly = {
  id: string
  titulo: string
  descripcion: string
  youtubeId: string
}

/** Lista de tutoriales en orden. Agrega más entradas cuando publiques nuevos videos. */
export const TUTORIALES_BELLY: TutorialBelly[] = [
  {
    id: 'intro-belly',
    titulo: 'Primeros pasos con Belly',
    descripcion: 'Recorrido inicial para configurar tu CRM y empezar a atender por WhatsApp.',
    youtubeId: 'IXl-Jm3-u40',
  },
]