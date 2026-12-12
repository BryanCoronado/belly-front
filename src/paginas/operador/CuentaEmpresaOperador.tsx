import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Building2, Copy, FileText, KeyRound, LogIn, MapPin, RefreshCw, Smartphone, UserRound } from 'lucide-react'
import { abrirSesionEmpresa, cambiarClaveEmpresa, entrarComoEmpresa, type EmpresaOperador } from '@/api'
import { Campo } from '@/components/Campo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { avisoError, avisoExito } from '@/lib/avisos'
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

        <EntrarComoAdmin empresa={empresa} />
        <ClaveAdmin empresa={empresa} />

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

function EntrarComoAdmin({ empresa }: { empresa: EmpresaOperador }) {
  const entrar = useMutation({
    mutationFn: () => entrarComoEmpresa(empresa.id),
    onSuccess: (sesion) => abrirSesionEmpresa(sesion),
    onError: (error) => avisoError(error, 'No se pudo entrar a esa cuenta'),
  })

  return (
    <Button className="w-full" onClick={() => entrar.mutate()} disabled={entrar.isPending}>
      <LogIn />
      Entrar como esta empresa
    </Button>
  )
}

function ClaveAdmin({ empresa }: { empresa: EmpresaOperador }) {
  const [clave, setClave] = useState('')
  const [copiado, setCopiado] = useState(false)
  const guardar = useMutation({
    mutationFn: () => cambiarClaveEmpresa(empresa.id, clave),
    onSuccess: () => {
      avisoExito('Contraseña actualizada', 'El admin entra con esta clave. Las sesiones abiertas se cerraron.')
    },
    onError: (error) => avisoError(error, 'No se pudo cambiar la contraseña'),
  })

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (clave.length < 8) {
      avisoError(new Error('Mínimo 8 caracteres.'), 'Revisa la contraseña')
      return
    }
    if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(clave) || !/\d/.test(clave)) {
      avisoError(new Error('Usa letras y números.'), 'Revisa la contraseña')
      return
    }
    guardar.mutate()
  }

  return (
    <Seccion icono={KeyRound} titulo="Contraseña del admin">
      <form className="space-y-3" onSubmit={enviar}>
        <p className="text-sm text-muted-foreground">
          La pones tú, sin la actual. Sirve si olvidó la clave. {empresa.admin_usuario ? `Usuario: @${empresa.admin_usuario}` : null}
        </p>
        <Campo
          etiqueta="Nueva contraseña"
          type="text"
          value={clave}
          onChange={(evento) => setClave(evento.target.value)}
          autoComplete="new-password"
          ayuda="Mínimo 8 caracteres, con letras y números."
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setClave(generarClave())
              setCopiado(false)
            }}
          >
            <RefreshCw />
            Generar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!clave}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(clave)
                setCopiado(true)
                window.setTimeout(() => setCopiado(false), 1500)
              } catch {
                avisoError(new Error('No se pudo copiar.'), 'Copia')
              }
            }}
          >
            <Copy />
            {copiado ? 'Copiada' : 'Copiar'}
          </Button>
          <Button type="submit" size="sm" disabled={guardar.isPending || clave.length < 8}>
            Guardar clave
          </Button>
        </div>
      </form>
    </Seccion>
  )
}

function generarClave(largo = 12): string {
  const letras = 'abcdefghijkmnopqrstuvwxyz'
  const mayus = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const nums = '23456789'
  const todos = letras + mayus + nums
  const base = [
    letras[Math.floor(Math.random() * letras.length)],
    mayus[Math.floor(Math.random() * mayus.length)],
    nums[Math.floor(Math.random() * nums.length)],
  ]
  const resto = Array.from({ length: Math.max(0, largo - base.length) }, () => todos[Math.floor(Math.random() * todos.length)])
  return [...base, ...resto].sort(() => Math.random() - 0.5).join('')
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
