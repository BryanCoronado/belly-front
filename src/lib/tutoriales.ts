/** Misma regla que la API: acepta watch, youtu.be, shorts, embed, live o el id suelto. */
export function idDeYoutube(enlace: string): string | null {
  const texto = enlace.trim()
  if (/^[A-Za-z0-9_-]{11}$/.test(texto)) {
    return texto
  }
  const coincide = texto.match(
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/i,
  )
  return coincide ? coincide[1] : null
}

export function miniaturaYoutube(id: string): string {
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`
}

export function enlaceYoutube(id: string): string {
  return `https://youtu.be/${id}`
}
