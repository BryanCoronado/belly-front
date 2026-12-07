import { ClipboardList } from 'lucide-react'
import type { ResumenAtencionIa } from '@/api'

const TIPOS: Record<string, string> = {
  compra: 'Quiere comprar',
  sin_registro: 'No lo tenemos registrado',
  sin_stock: 'Sin stock',
  mayor: 'Pide por mayor',
  reclamo: 'Reclamo',
}

/** Lo que el vendedor necesita para seguir: datos del cliente, qué busca, qué se le cotizó y el pedido. */
export function TarjetaResumenIa({ resumen, compacta = false }: { resumen: ResumenAtencionIa; compacta?: boolean }) {
  return (
    <div className="space-y-2 rounded-lg border border-emerald-200 bg-white p-3 text-sm shadow-xs">
      {!compacta ? (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
          <ClipboardList className="size-3.5" />
          Resumen para el vendedor
        </p>
      ) : null}

      {resumen.tipo || resumen.motivo ? (
        <p className="text-xs">
          {resumen.tipo && TIPOS[resumen.tipo] ? <span className="mr-1.5 rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800">{TIPOS[resumen.tipo]}</span> : null}
          <span className="text-muted-foreground">{resumen.motivo}</span>
        </p>
      ) : null}

      {resumen.pedido ? (
        <div className="rounded-md bg-emerald-50 px-2.5 py-2">
          <p className="font-medium">{resumen.pedido.producto}</p>
          <p className="text-xs text-emerald-900">
            {[resumen.pedido.precio, resumen.pedido.tipo_venta ? `por ${resumen.pedido.tipo_venta}` : '', resumen.pedido.cantidad ? `${resumen.pedido.cantidad} und.` : '']
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      ) : null}

      {resumen.datos.length ? (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
          {resumen.datos.map((d) => (
            <div key={d.etiqueta} className="min-w-0">
              <dt className="text-[11px] text-muted-foreground">{d.etiqueta}</dt>
              <dd className="truncate font-medium" title={d.valor}>
                {d.valor}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {resumen.fuente ? <p className="text-[11px] text-muted-foreground">Fuente: {resumen.fuente}</p> : null}
      {resumen.busca ? (
        <p className="text-xs">
          <span className="text-muted-foreground">Busca: </span>
          {resumen.busca}
        </p>
      ) : null}

      {resumen.cotizados.length ? (
        <div className="space-y-0.5">
          <p className="text-[11px] text-muted-foreground">Se le cotizó</p>
          <ul className="space-y-0.5 text-xs">
            {resumen.cotizados.map((c) => (
              <li key={`${c.id}-${c.tipo_venta}`} className="flex justify-between gap-2">
                <span className="truncate">
                  {c.nombre}
                  {c.marca ? ` · ${c.marca}` : ''}
                </span>
                <span className="shrink-0 tabular-nums">
                  {c.precio} <span className="text-muted-foreground">({c.tipo_venta})</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
