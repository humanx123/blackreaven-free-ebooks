// Expone a la interfaz los mismos plugins que la app Android (Libros, OpenFile, TorHttp) y, solo en Windows, Kokoro y Carpetas.
const { contextBridge, ipcRenderer } = require('electron')

const plugin = (nombre, metodos) => Object.fromEntries(metodos.map((m) => [m, async (datos) => {
  const r = await ipcRenderer.invoke(`${nombre}.${m}`, datos)
  if (r.error) throw new Error(r.error) // invoke() añadiría un prefijo al código de error
  return r.valor
}]))

contextBridge.exposeInMainWorld('escritorio', {
  Libros: {
    ...plugin('Libros', ['bajar', 'cancelar', 'escribir', 'borrar', 'abrir', 'leer', 'guardarTexto', 'exportar', 'compartir', 'compartirVarios']),
    addListener: async (evento, fn) => {
      const oyente = (_e, datos) => fn(datos)
      ipcRenderer.on(evento, oyente)
      return { remove: () => { ipcRenderer.off(evento, oyente) } }
    },
  },
  Carpetas: plugin('Carpetas', ['estado', 'elegir', 'restaurar', 'listar', 'leer']),
  OpenFile: plugin('OpenFile', ['abrirEnlace', 'abrirBilletera']),
  TorHttp: plugin('TorHttp', ['estado', 'iniciar', 'instalar', 'pedir']),
  Kokoro: plugin('Kokoro', ['estado', 'instalar', 'cancelar', 'quitar', 'voces', 'hablar']),
})
