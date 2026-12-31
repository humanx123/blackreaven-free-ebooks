// Biblioteca local.
// - Los datos de cada libro viven en IndexedDB («fichas») y se listan sin cargar los archivos.
// - Android: el archivo está en el almacenamiento privado de la app (plugin nativo Libros) y `ficha.archivo` es su ruta.
// - Windows: igual que Android, con el proceso principal de Electron (windows/main.cjs).
// - Web: el archivo está en IndexedDB («archivos»).
import { escritorio, nativo, plugin } from './repo/red.js'
import { nombreArchivo, extSegura } from './util.js'

export const Libros = plugin('Libros')
const TROZO = 3 * 256 * 1024 // múltiplo de 3: cada trozo base64 se puede decodificar por separado
let _db

function abrirDb() {
  _db ||= new Promise((ok, mal) => {
    const req = indexedDB.open('blackreaven-library-v1', 2)
    req.onupgradeneeded = () => {
      const db = req.result
      const fichas = db.createObjectStore('fichas', { keyPath: 'id' })
      const archivos = db.createObjectStore('archivos')
      if (!db.objectStoreNames.contains('books')) return
      // Versión 1: ficha y archivo juntos en «books». Se separan uno a uno para no cargarlos todos en memoria.
      req.transaction.objectStore('books').openCursor().onsuccess = (e) => {
        const cursor = e.target.result
        if (!cursor) { db.deleteObjectStore('books'); return }
        const { bytes, ...ficha } = cursor.value
        archivos.put(bytes, ficha.id)
        fichas.put(ficha)
        cursor.delete()
        cursor.continue()
      }
    }
    req.onsuccess = () => ok(req.result)
    req.onerror = () => { _db = null; mal(req.error) }
  })
  return _db
}

async function op(almacen, modo, fn) {
  const db = await abrirDb()
  return new Promise((ok, mal) => {
    const tx = db.transaction(almacen, modo)
    const req = fn(tx.objectStore(almacen))
    tx.oncomplete = () => ok(req.result)
    tx.onerror = tx.onabort = () => mal(tx.error || new Error('E_SPACE'))
  })
}

export const listarLibros = () => op('fichas', 'readonly', (s) => s.getAll())
const guardarFicha = (f) => op('fichas', 'readwrite', (s) => s.put(f))
const leerBytes = (id) => op('archivos', 'readonly', (s) => s.get(id))

function aBase64(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/** Copia un Blob al almacenamiento nativo por trozos → ruta relativa. */
async function escribirNativo(ficha, blob) {
  const { nombre, extension } = nombreArchivo(ficha)
  let r
  for (let i = 0; i < blob.size || i === 0; i += TROZO) {
    const datos = aBase64(new Uint8Array(await blob.slice(i, i + TROZO).arrayBuffer()))
    r = await Libros.escribir({ id: ficha.id, nombre, extension, datos, inicio: i === 0, fin: i + TROZO >= blob.size })
  }
  return r.archivo
}

/** Android: pasa a archivos nativos los libros guardados por versiones anteriores a la 1.4. */
export async function migrarANativo() {
  if (!nativo()) return
  for (const ficha of await listarLibros()) {
    if (ficha.archivo) continue
    const bytes = await leerBytes(ficha.id)
    if (!bytes) continue
    const archivo = await escribirNativo(ficha, new Blob([bytes]))
    await guardarFicha({ ...ficha, archivo })
    await op('archivos', 'readwrite', (s) => s.delete(ficha.id))
  }
}

/** Guarda la ficha de un libro que el plugin nativo ya descargó. */
export async function registrarDescarga(libro, { archivo, tamano }) {
  const ficha = {
    id: libro.id, titulo: libro.titulo, autor: libro.autor || '', extension: extSegura(libro.extension), tamano, archivo, saved: Date.now(), origen: libro.fuente,
    idioma: libro.idioma || '', anio: libro.anio || '', editorial: libro.editorial || '',
  }
  await guardarFicha(ficha)
  return ficha
}

/** Guarda en la biblioteca un libro que ya está en memoria: { id, titulo, autor, extension, origen }. */
export async function guardarLibro(datos, blob) {
  const ficha = { ...datos, extension: extSegura(datos.extension), tamano: blob.size, saved: Date.now() }
  if (nativo()) ficha.archivo = await escribirNativo(ficha, blob)
  else { const bytes = await blob.arrayBuffer(); await op('archivos', 'readwrite', (s) => s.put(bytes, ficha.id)) }
  await guardarFicha(ficha)
  return ficha
}
/** Bytes de un archivo del plugin Libros o Carpetas. En Android llega por trozos en base64. */
export async function leerNativo(origen, { archivo, tamano }) {
  if (escritorio) return origen.leer({ archivo })
  const bytes = new Uint8Array(tamano)
  for (let desde = 0; desde < tamano;) {
    const trozo = atob((await origen.leer({ archivo, desde })).datos)
    if (!trozo || desde + trozo.length > tamano) throw new Error('E_MISSING') // cambió desde que se listó
    for (let i = 0; i < trozo.length; i++) bytes[desde + i] = trozo.charCodeAt(i)
    desde += trozo.length
  }
  return bytes
}
export const leerLibro = async (ficha) => (nativo() ? leerNativo(Libros, ficha) : leerBytes(ficha.id))

export function importarArchivo(file) {
  const punto = file.name.lastIndexOf('.')
  return guardarLibro({
    id: `import-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, titulo: punto > 0 ? file.name.slice(0, punto) : file.name, autor: '',
    extension: punto > 0 ? file.name.slice(punto + 1) : '', origen: 'import',
  }, file)
}

export async function borrarLibro(ficha) {
  if (nativo()) await Libros.borrar({ id: ficha.id })
  await op('archivos', 'readwrite', (s) => s.delete(ficha.id))
  await op('fichas', 'readwrite', (s) => s.delete(ficha.id))
}

const MIME = {
  pdf: 'application/pdf', epub: 'application/epub+zip', mobi: 'application/x-mobipocket-ebook', azw: 'application/vnd.amazon.ebook', azw3: 'application/vnd.amazon.ebook', fb2: 'application/x-fictionbook+xml',
  djvu: 'image/vnd.djvu', cbz: 'application/vnd.comicbook+zip', cbr: 'application/vnd.comicbook-rar', txt: 'text/plain', html: 'text/html', htm: 'text/html',
}
const mime = (f) => MIME[f.extension] || 'application/octet-stream'

async function urlWeb(ficha) {
  const bytes = await leerBytes(ficha.id)
  if (!bytes) throw new Error('E_MISSING')
  const url = URL.createObjectURL(new Blob([bytes], { type: mime(ficha) }))
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  return url
}
function descargarWeb(url, ficha) {
  const { nombre, extension } = nombreArchivo(ficha)
  Object.assign(document.createElement('a'), { href: url, download: `${nombre}.${extension}` }).click()
}

export async function abrirLibro(ficha) {
  if (nativo()) return Libros.abrir({ archivo: ficha.archivo, mime: mime(ficha) })
  const url = await urlWeb(ficha)
  if (!['pdf', 'txt', 'html', 'htm'].includes(ficha.extension) || !window.open(url, '_blank')) descargarWeb(url, ficha)
}

/** Android: copia a Descargas/Blackreaven. Web: descarga del navegador. */
export async function exportarLibro(ficha) {
  if (nativo()) return Libros.exportar({ archivo: ficha.archivo, mime: mime(ficha) })
  descargarWeb(await urlWeb(ficha), ficha)
}

// Web: Web Share API with the file (Android Chrome, Safari, Edge). Where it is missing the button is hidden.
export const puedeCompartir = () => nativo() || (typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [new File([''], 'a.txt', { type: 'text/plain' })] }))
async function archivoWeb(ficha) {
  const bytes = await leerBytes(ficha.id)
  if (!bytes) throw new Error('E_MISSING')
  const { nombre, extension } = nombreArchivo(ficha)
  return new File([bytes], `${nombre}.${extension}`, { type: mime(ficha) })
}
async function compartirWeb(fichas) {
  const files = await Promise.all(fichas.map(archivoWeb))
  try { await navigator.share({ files, title: fichas.length === 1 ? fichas[0].titulo : 'Blackreaven' }) } catch (e) { if (e?.name !== 'AbortError') throw e }
}
export const compartirLibro = (ficha) => (nativo() ? Libros.compartir({ archivo: ficha.archivo, mime: mime(ficha) }) : compartirWeb([ficha]))
export const compartirLibros = (fichas) => (nativo() ? Libros.compartirVarios({ archivos: fichas.map((f) => f.archivo) }) : compartirWeb(fichas))
