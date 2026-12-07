import { useRef, useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import { CheckCircle2, Download, FileSpreadsheet, LoaderCircle, TriangleAlert, Upload } from 'lucide-react'
import { importarProductos, type CampoIa, type ResultadoImportacionCatalogo } from '@/api'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { avisoError } from '@/lib/avisos'
import { ACEPTA_HOJA, descargarCsv } from '@/lib/csv'
import { cn } from '@/lib/utils'
import { useColumnasAplica } from './columnas-aplica'

const COLUMNAS = [
  'Nombre',
  'Familia',
  'Código',
  'Marca',
  'Precio',
  'Precio oferta',
  'Moneda',
  'Unidad',
  'Stock',
  'Disponibilidad',
  'Por mayor',
  'Precio mayor',
  'Desde',
  'Equivalentes',
  'Resumen',
  'Descripción',
  'Imagen',
] as const

type Ejemplo = Partial<Record<(typeof COLUMNAS)[number], string>> & { aplica?: Record<string, string>[] }

const EJEMPLOS_VEHICULO: Ejemplo[] = [
  {
    Nombre: 'Soporte de motor Hilux',
    Familia: 'Motor',
    Código: 'SOP-HIL-001',
    Marca: 'Nakata',
    Precio: '350',
    Stock: '12',
    'Por mayor': 'sí',
    'Precio mayor': '280',
    Desde: '6',
    Equivalentes: '54402-0K050, SOPHILUX',
    aplica: [{ marca: 'Toyota', modelo: 'Hilux', anio: '2016-2022', motor: '2.4' }],
  },
  {
    Nombre: 'Soporte de motor Fortuner',
    Familia: 'Motor',
    Código: 'SOP-FOR-002',
    Marca: 'Febest',
    Precio: '390',
    Stock: '8',
    'Por mayor': 'no',
    Equivalentes: '54402-0K080',
    aplica: [{ marca: 'Toyota', modelo: 'Fortuner', anio: '2016-2022', motor: '2.7' }],
  },
  {
    Nombre: 'Kit de embrague Hilux / Fortuner',
    Familia: 'Motor',
    Código: 'EMB-TOY-003',
    Marca: 'Valeo',
    Precio: '890',
    Stock: '5',
    'Por mayor': 'sí',
    'Precio mayor': '750',
    Desde: '3',
    Equivalentes: '828222',
    aplica: [
      { marca: 'Toyota', modelo: 'Hilux', anio: '2016-2022', motor: '2.4' },
      { marca: 'Toyota', modelo: 'Fortuner', anio: '2016-2020', motor: '2.7' },
    ],
  },
  {
    Nombre: 'Pastillas de freno Hilux',
    Familia: 'Frenos',
    Código: 'PAS-HIL-004',
    Marca: 'Bosch',
    Precio: '180',
    Stock: '40',
    'Por mayor': 'sí',
    'Precio mayor': '145',
    Desde: '10',
    Equivalentes: '0986494114',
    aplica: [{ marca: 'Toyota', modelo: 'Hilux', anio: '2016+' }],
  },
  {
    Nombre: 'Filtro de aceite Hilux',
    Familia: 'Filtros',
    Código: 'FIL-ACE-006',
    Marca: 'Mann',
    Precio: '45',
    Stock: '80',
    'Por mayor': 'sí',
    'Precio mayor': '32',
    Desde: '20',
    Equivalentes: 'W610/6, 90915-YZZD2',
    aplica: [{ marca: 'Toyota', modelo: 'Hilux / Fortuner', anio: '2016+', motor: '2.4 / 2.7' }],
  },
  {
    Nombre: 'Filtro de aire Hilux',
    Familia: 'Filtros',
    Código: 'FIL-AIR-007',
    Marca: 'Mann',
    Precio: '65',
    Stock: '0',
    'Por mayor': 'no',
    aplica: [{ marca: 'Toyota', modelo: 'Hilux', anio: '2016-2022', motor: '2.4' }],
  },
]

const EJEMPLOS_TIENDA: Ejemplo[] = [
  { Nombre: 'Polo básico algodón', Familia: 'Polos', Código: 'POL-001', Marca: 'Propia', Precio: '39.90', Stock: '50', 'Por mayor': 'sí', 'Precio mayor': '29', Desde: '12' },
  { Nombre: 'Casaca impermeable', Familia: 'Casacas', Código: 'CAS-002', Precio: '149', 'Precio oferta': '119', Stock: '10' },
  { Nombre: 'Gorra bordada', Familia: 'Accesorios', Código: 'GOR-003', Precio: '25', Disponibilidad: 'a pedido' },
]

function filasPlantilla(aplica: CampoIa[]): string[][] {
  const vehiculo = aplica.some((c) => c.clave === 'modelo')
  const ejemplos = vehiculo ? EJEMPLOS_VEHICULO : EJEMPLOS_TIENDA
  const titulos = [...COLUMNAS, ...aplica.map((c) => `Aplica ${c.etiqueta.toLowerCase()}`)]
  const filas: string[][] = [titulos]
  for (const ejemplo of ejemplos) {
    const combinaciones = ejemplo.aplica?.length ? ejemplo.aplica : [{}]
    combinaciones.forEach((combinacion, i) => {
      filas.push([
        ...COLUMNAS.map((col) => (i === 0 || col === 'Código' ? (ejemplo[col] ?? '') : '')),
        ...aplica.map((c) => combinacion[c.clave] ?? ''),
      ])
    })
  }
  return filas
}

/** Carga masiva desde Excel o CSV: crea familias que falten y actualiza por código. */
export function ImportarProductos({ alCerrar, alImportar }: { alCerrar: () => void; alImportar: () => void }) {
  const aplica = useColumnasAplica()
  const entrada = useRef<HTMLInputElement>(null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [actualizar, setActualizar] = useState(true)
  const [arrastrando, setArrastrando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoImportacionCatalogo | null>(null)

  const importar = useMutation({
    mutationFn: () => importarProductos(archivo as File, actualizar),
    onSuccess: (r) => {
      setResultado(r)
      alImportar()
    },
    onError: (error) => avisoError(error, 'No se pudo importar'),
  })

  const elegir = (lista: FileList | null | undefined) => {
    const elegido = lista?.[0]
    if (elegido) {
      setArchivo(elegido)
      setResultado(null)
    }
  }

  if (resultado) {
    const total = resultado.creados + resultado.actualizados
    return (
      <div className="grid gap-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Cifra etiqueta="Creados" valor={resultado.creados} />
          <Cifra etiqueta="Actualizados" valor={resultado.actualizados} />
          <Cifra etiqueta="Familias nuevas" valor={resultado.familias_creadas} />
          <Cifra etiqueta={resultado.omitidos ? 'Sin tocar' : 'Con errores'} valor={resultado.omitidos || resultado.errores.length} alerta={!resultado.omitidos && resultado.errores.length > 0} />
        </div>
        {total > 0 ? (
          <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            <CheckCircle2 className="size-4 shrink-0" />
            Listo: {total} {total === 1 ? 'producto quedó' : 'productos quedaron'} en tu catálogo.
          </p>
        ) : null}
        {resultado.errores.length ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-amber-900">
              <TriangleAlert className="size-4" />
              Revisa estas filas en tu archivo y vuelve a subirlo (lo que ya entró se actualiza, no se duplica)
            </p>
            <ul className="max-h-48 space-y-1 overflow-y-auto text-xs text-amber-900">
              {resultado.errores.map((error) => (
                <li key={error}>• {error}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setResultado(null)}>
            Subir otro archivo
          </Button>
          <Button type="button" onClick={alCerrar}>
            Terminar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Paso numero={1} titulo="Descarga la plantilla">
          <p className="text-sm text-muted-foreground">Ábrela en Excel, borra los ejemplos y llena tus productos. Puedes guardarla como .xlsx o CSV.</p>
          <Button type="button" variant="outline" className="w-fit" onClick={() => descargarCsv('plantilla-productos.csv', filasPlantilla(aplica))}>
            <Download />
            Plantilla con ejemplos
          </Button>
        </Paso>

        <Paso numero={2} titulo="Sube tu archivo">
          <input ref={entrada} type="file" accept={ACEPTA_HOJA} hidden onChange={(e) => elegir(e.target.files)} />
          <button
            type="button"
            onClick={() => entrada.current?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              setArrastrando(true)
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => {
              e.preventDefault()
              setArrastrando(false)
              elegir(e.dataTransfer.files)
            }}
            className={cn(
              'flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed p-4 text-center text-sm transition-colors',
              arrastrando ? 'border-primary bg-primary/5' : 'hover:bg-muted/60',
            )}
          >
            <FileSpreadsheet className="size-6 text-muted-foreground" />
            {archivo ? (
              <span className="font-medium break-all">{archivo.name}</span>
            ) : (
              <span className="text-muted-foreground">Arrastra aquí tu Excel o CSV, o haz clic para elegirlo</span>
            )}
          </button>
        </Paso>
      </div>

      <div className="rounded-lg border bg-muted/30 p-4 text-sm">
        <p className="mb-2 font-medium">Cómo llenar el archivo</p>
        <ul className="grid gap-x-6 gap-y-1.5 text-muted-foreground md:grid-cols-2">
          <li>
            <b className="text-foreground">Nombre</b> es lo único obligatorio.
          </li>
          <li>
            <b className="text-foreground">Familia</b>: si no existe, se crea sola.
          </li>
          <li>
            <b className="text-foreground">Código</b>: si ya existe, se actualiza ese producto (no se duplica).
          </li>
          <li>
            <b className="text-foreground">Stock</b>: vacío = no lo controlas; 0 = agotado.
          </li>
          <li>
            <b className="text-foreground">Por mayor</b>: «sí» o «no». Con «Precio mayor» y «Desde» (unidades).
          </li>
          <li>
            <b className="text-foreground">Equivalentes</b>: otros códigos, separados por coma.
          </li>
          {aplica.length ? (
            <li className="md:col-span-2">
              <b className="text-foreground">Aplica {aplica.map((c) => c.etiqueta.toLowerCase()).join(' / ')}</b>: para qué le sirve. Si le sirve a varios, repite el código en otra fila
              solo con esas columnas. Años como «2016-2022» o «2016+».
            </li>
          ) : null}
          <li className="md:col-span-2">Las celdas vacías no borran lo que ya tenía el producto. Las fotos se suben después desde cada producto.</li>
        </ul>
      </div>

      <label className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3">
        <span>
          <span className="block text-sm font-medium">Actualizar los que ya existen</span>
          <span className="text-xs text-muted-foreground">Mismo código (o mismo nombre si no tiene código). Apagado: solo agrega los nuevos.</span>
        </span>
        <Switch checked={actualizar} onCheckedChange={setActualizar} />
      </label>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={alCerrar}>
          Cancelar
        </Button>
        <Button type="button" disabled={!archivo || importar.isPending} onClick={() => importar.mutate()}>
          {importar.isPending ? <LoaderCircle className="animate-spin" /> : <Upload />}
          Importar
        </Button>
      </div>
    </div>
  )
}

function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-3 rounded-lg border p-4">
      <p className="flex items-center gap-2 font-medium">
        <span className="flex size-6 items-center justify-center rounded-full bg-foreground text-xs text-background">{numero}</span>
        {titulo}
      </p>
      {children}
    </div>
  )
}

function Cifra({ etiqueta, valor, alerta = false }: { etiqueta: string; valor: number; alerta?: boolean }) {
  return (
    <div className={cn('rounded-lg border px-3 py-2', alerta && 'border-amber-200 bg-amber-50')}>
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{etiqueta}</p>
      <p className="text-xl font-semibold tabular-nums">{valor}</p>
    </div>
  )
}
