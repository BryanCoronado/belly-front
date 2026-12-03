import { Link, Outlet } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { moduloDeRutaPlan, planPermite, textoModulo, useModulosPlan } from '@/lib/modulosPlan'

/** Si la pantalla no entra en el plan, no se monta: el servidor también la rechaza. */
export function PlanCerrado({ ruta }: { ruta: string }) {
  const modulos = useModulosPlan()
  const modulo = moduloDeRutaPlan(ruta)
  if (planPermite(modulos, modulo) || !modulo) {
    return <Outlet />
  }
  const { que, plan } = textoModulo(modulo)
  const extra = modulo === 'ia' ? ', o lo agregas en Membresía' : ''

  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-md flex-col items-start justify-center gap-3 px-4 py-16">
      <h1 className="text-xl font-semibold tracking-tight">Tu plan no incluye {que}</h1>
      <p className="text-sm text-muted-foreground">
        Está en el plan {plan}
        {extra}. Los chats siguen llegando igual.
      </p>
      <Link to="/cuenta" className={buttonVariants()}>
        Ver planes
      </Link>
    </div>
  )
}
