/** CSV con «;» y BOM: Excel en español lo abre en columnas y con tildes. */
export function descargarCsv(nombre: string, filas: string[][]) {
  const texto = filas.map((fila) => fila.map((celda) => `"${celda.replaceAll('"', '""')}"`).join(';')).join('\r\n')
  const enlace = document.createElement('a')
  enlace.href = URL.createObjectURL(new Blob(['\uFEFF' + texto], { type: 'text/csv;charset=utf-8' }))
  enlace.download = nombre
  enlace.click()
  URL.revokeObjectURL(enlace.href)
}

export const ACEPTA_HOJA = '.xlsx,.csv,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
