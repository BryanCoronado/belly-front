import type { ReactNode } from 'react'
import { Building2, FileText, MapPin, Smartphone, UserRound } from 'lucide-react'
import type { EmpresaOperador } from '@/api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { enlaceWhatsapp, etiquetaPais, formatearTelefono } from '@/lib/paises'
import { cn } from '@/lib/utils'

export function CuentaEmpresaOperador({
  empresa,
  alCerrar,
  alSuscripcion,
}: {
  empresa: EmpresaOperador | null
  alCerrar: () => void
  alSuscripcion: (empresa: EmpresaOperador) => void
}) {
  return (
    <Sheet open={empresa !== null} onOpenChange={(abierto) => !abierto && alCerrar()}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        {empresa ? <Ficha empresa={empresa} alSuscripcion={() => alSuscripcion(empresa)} /> : null}
      </SheetContent>
    </Sheet>
  )
}

function Ficha({ empresa, alSuscripcion }: { empresa: EmpresaOperador; alSuscripcion: () => void }) {
  const celular = enlaceWhatsapp(empresa.admin_celular)
  const pais = etiquetaPais(empresa.codigo_pais)
  const documento = [empresa.tipo_doc?.toUpperCase(), empresa.numero_doc].filter(Boolean).join(' ')
  const numeros = empresa.whatsapp_numeros ?? []

  return (
    <>
      <SheetHeader className="gap-2 border-b p-6 pr-12">
        <SheetTitle className="text-lg">{empresa.nombre}</SheetTitle>
        <SheetDescription>
          {empresa.plan_nombre || empresa.plan}
          {empresa.slug ? ` · ${empresa.slug}` : ''}
        </SheetDescription>
        <div className="flex flex-wrap items-center gap-2">
          {empresa.estado === 1 ? <Badge variant="secondary">Activa</Badge> : <Badge variant="outline">Pausada</Badge>}
          {empresa.whatsapp ? (
            <Badge variant="secondary" className="bg-emerald-50 text-emerald-800">
              WhatsApp conectado
            </Badge>
          ) : (
            <Badge variant="outline">Sin WhatsApp</Badge>
          )}
        </div>
      </SheetHeader>

      <div className="space-y-6 p-6">
        <Seccion icono={UserRound} titulo="Quién se registró">
          <Dato titulo="Nombre" valor={empresa.admin_nombre || '—'} />
          <Dato titulo="Usuario" valor={empresa.admin_usuario ? `@${empresa.admin_usuario}` : '—'} />
          <Dato titulo="Correo" valor={empresa.admin_correo || empresa.correo || '—'} />
          <Dato
            titulo="Teléfono"
            valor={
              celular ? (
                <a href={celular} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 hover:underline">
                  {formatearTelefono(empresa.admin_celular)}
                </a>
              ) : (
                formatearTelefono(empresa.admin_celular)
              )
            }
          />
          <Dato titulo="País" valor={pais} />
          <Dato titulo="Registrada" valor={fechaLarga(empresa.creada)} />
        </Seccion>

        {documento || empresa.razon_social || empresa.direccion_fiscal || empresa.representante_nombre ? (
          <Seccion icono={FileText} titulo="Documento y empresa">
            {documento ? <Dato titulo="Documento" valor={documento} /> : null}
            {empresa.razon_social ? <Dato titulo="Razón social" valor={empresa.razon_social} /> : null}
            {empresa.representante_nombre ? <Dato titulo="Representante" valor={empresa.representante_nombre} /> : null}
            {empresa.estado_sunat || empresa.condicion_sunat ? (
              <Dato titulo="SUNAT" valor={[empresa.estado_sunat, empresa.condicion_sunat].filter(Boolean).join(' · ')} />
            ) : null}
            {empresa.direccion_fiscal ? (
              <Dato
                titulo="Dirección"
                valor={
                  <span className="inline-flex items-start gap-1.5">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    {empresa.direccion_fiscal}
                    {empresa.ubigeo ? ` · ${empresa.ubigeo}` : ''}
                  </span>
                }
              />
            ) : null}
          </Seccion>
        ) : null}

        <Seccion icono={Smartphone} titulo="WhatsApp Business">
          {numeros.length > 0 ? (
            numeros.map((numero) => (
              <Dato
                key={numero}
                titulo="Número conectado"
                valor={
                  <a href={enlaceWhatsapp(numero) ?? '#'} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 hover:underline">
                    {formatearTelefono(numero)}
                  </a>
                }
              />
            ))
          ) : (
            <p className="text-sm text-muted-foreground">Todavía no conectaron un número.</p>
          )}
        </Seccion>

        <Seccion icono={Building2} titulo="Uso del mes">
          <Dato titulo="Chats" valor={`${empresa.uso?.conversaciones ?? 0} / ${empresa.limites?.conversaciones || '∞'}`} />
          <Dato titulo="Personas" valor={`${empresa.uso?.personas ?? empresa.personas} / ${empresa.limites?.personas || '∞'}`} />
          <Dato titulo="Grupos" valor={`${empresa.uso?.equipos ?? 0} / ${empresa.limites?.equipos || '∞'}`} />
          <Dato titulo="Flujos" valor={`${empresa.uso?.flujos ?? 0} / ${empresa.limites?.flujos || '∞'}`} />
        </Seccion>

        <Button className="w-full" variant="outline" onClick={alSuscripcion}>
          Ver suscripción y cobros
        </Button>
      </div>
    </>
  )
}

function Seccion({ icono: Icono, titulo, children }: { icono: typeof UserRound; titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold">
        <Icono className="size-4 text-muted-foreground" />
        {titulo}
      </h3>
      <dl className="grid gap-2">{children}</dl>
    </section>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: ReactNode }) {
  return (
    <div className={cn('rounded-lg bg-muted/60 px-3 py-2')}>
      <dt className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">{titulo}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{valor}</dd>
    </div>
  )
}

function fechaLarga(valor: string | null) {
  if (!valor) return '—'
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) return valor
  return fecha.toLocaleString('es-PE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
