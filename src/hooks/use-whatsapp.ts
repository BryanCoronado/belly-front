import { useQuery } from '@tanstack/react-query'
import { leerWhatsappConectado, type NumeroConectado } from '@/api'

export const CLAVE_WHATSAPP_CONECTADO = ['whatsapp-conectado'] as const

const SIN_NUMEROS: NumeroConectado[] = []

export function useWhatsappConectado() {
  const consulta = useQuery({
    queryKey: CLAVE_WHATSAPP_CONECTADO,
    queryFn: leerWhatsappConectado,
    staleTime: 60_000,
  })
  const numeros = consulta.data?.numeros ?? SIN_NUMEROS
  return {
    conectado: consulta.data?.conectado === true,
    cargando: consulta.isPending,
    numeros,
    variosNumeros: numeros.length > 1,
  }
}

export function etiquetaNumero(numero: Pick<NumeroConectado, 'nombre' | 'telefono'>): string {
  const telefono = numero.telefono ? `+${numero.telefono}` : ''
  return numero.nombre && telefono ? `${numero.nombre} · ${telefono}` : numero.nombre || telefono || 'WhatsApp'
}
