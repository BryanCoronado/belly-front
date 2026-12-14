import type { ComponentProps } from 'react'
import { GraduationCap, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { IconoWhatsapp } from '@/components/IconoWhatsapp'
import { buttonVariants } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { COMUNIDAD_WHATSAPP, TELEFONO_BELLY, enlaceVentas } from '@/lib/ventas'
import { cn } from '@/lib/utils'

function abrir(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

/** Botón visible en el CRM: entra al grupo de WhatsApp de Belly. */
export function BotonComunidad({ corto = false, className, ...rest }: { corto?: boolean } & ComponentProps<'a'>) {
  return (
    <a
      href={COMUNIDAD_WHATSAPP}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), className)}
      {...rest}
    >
      <Users className="size-4" />
      {corto ? 'Comunidad' : 'Únete a nuestra comunidad'}
    </a>
  )
}

/** WhatsApp directo al número de Belly. */
export function BotonContactoBelly({ className, ...rest }: ComponentProps<'a'>) {
  return (
    <a href={enlaceVentas()} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), className)} {...rest}>
      <IconoWhatsapp className="size-4" />
      Escríbenos · {TELEFONO_BELLY}
    </a>
  )
}

export function ItemsAyudaBelly() {
  const navegar = useNavigate()

  return (
    <>
      <DropdownMenuItem onClick={() => navegar('/tutoriales')}>
        <GraduationCap />
        Tutoriales
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => abrir(COMUNIDAD_WHATSAPP)}>
        <Users />
        Únete a nuestra comunidad
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => abrir(enlaceVentas())}>
        <IconoWhatsapp />
        Escríbenos · {TELEFONO_BELLY}
      </DropdownMenuItem>
    </>
  )
}
