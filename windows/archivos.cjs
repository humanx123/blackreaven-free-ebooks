// Reglas de archivos de la biblioteca: las mismas que LibrosPlugin.java.
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const idSeguro = (id) => { if (!/^[A-Za-z0-9_-]{1,120}$/.test(id || '')) throw new Error('E_LINK'); return id }

function nombreSeguro(nombre, extension) {
  let limpio = String(nombre || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').slice(0, 140).replace(/^[.\s]+|[.\s]+$/g, '') || 'ebook'
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(limpio)) limpio = `_${limpio}` // nombres reservados de Windows
  return `${limpio}.${/^[A-Za-z0-9]{1,8}$/.test(extension || '') ? extension.toLowerCase() : 'bin'}`
}

/** Ruta absoluta de un libro guardado; rechaza todo lo que quede fuera de la biblioteca. */
function rutaDentro(base, archivo) {
  const ruta = path.resolve(base, String(archivo || ''))
  if (!ruta.startsWith(path.resolve(base) + path.sep)) throw new Error('E_MISSING')
  return ruta
}

// La extensión viene del catálogo: abrir un .exe o .js «libro» en Windows lo ejecutaría.
const LEGIBLES = new Set(['pdf', 'epub', 'mobi', 'azw', 'azw3', 'fb2', 'djvu', 'cbz', 'cbr', 'txt', 'rtf', 'lit', 'html', 'htm', 'zip', 'rar'])
const sePuedeAbrir = (ruta) => LEGIBLES.has(path.extname(ruta).slice(1).toLowerCase())

/** Hay servidores que responden 200 con una página de error: eso no se guarda como libro. */
function comprobarLibro(inicio, tamano, extension) {
  const texto = inicio.toString('latin1')
  const html = /^(ï»¿)?\s*<(!doctype html|html)/i.test(texto)
  if (tamano < 64 || (html && !/^htm/i.test(extension)) || (/^epub$/i.test(extension) && !texto.startsWith('PK')) || (/^pdf$/i.test(extension) && !texto.includes('%PDF'))) throw new Error('E_NOT_BOOK')
}

/** Una carpeta es la otra o está dentro de ella. */
function seSolapan(a, b) {
  const [x, y] = [a, b].map((r) => (path.resolve(r) + path.sep).replace(/[\\/]+$/, path.sep).toLowerCase())
  return x.startsWith(y) || y.startsWith(x)
}

const huellas = new Map() // ruta → { sello, huella }: no se vuelve a leer un archivo que no cambió
async function huella(ruta, { size, mtimeMs }) {
  const sello = `${size}-${mtimeMs}`
  if (huellas.get(ruta)?.sello !== sello) {
    const h = createHash('sha256')
    for await (const trozo of fs.createReadStream(ruta)) h.update(trozo)
    huellas.set(ruta, { sello, huella: h.digest('hex') })
  }
  return huellas.get(ruta).huella
}

/** Libros de la carpeta compartida y sus subcarpetas, sin seguir enlaces. Omite las copias de los libros `excluidos`, aunque cambien de nombre. */
async function listarCarpeta(base, excluidos = []) {
  const vetados = new Map() // tamaño → rutas de la biblioteca que no salen a la red
  for (const ruta of excluidos) {
    const s = await fs.promises.stat(ruta).catch(() => null)
    if (s) vetados.set(s.size, [...(vetados.get(s.size) || []), { ruta, s }])
  }
  const libros = []
  const pendientes = [base]
  while (pendientes.length && libros.length < 5000) {
    const dir = pendientes.pop()
    for (const e of await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const ruta = path.join(dir, e.name)
      if (e.isDirectory()) pendientes.push(ruta)
      if (!e.isFile() || !sePuedeAbrir(ruta)) continue
      try {
        const s = await fs.promises.stat(ruta)
        let vetado = false
        for (const v of vetados.get(s.size) || []) vetado ||= await huella(ruta, s) === await huella(v.ruta, v.s)
        if (vetado) continue
        const archivo = path.relative(base, ruta)
        const { name, ext } = path.parse(e.name)
        // El id no revela a los demás el nombre de las subcarpetas.
        libros.push({ id: `c-${createHash('sha256').update(archivo).digest('hex').slice(0, 24)}`, titulo: name, autor: '', extension: ext.slice(1).toLowerCase(), tamano: s.size, archivo })
      } catch { /* en uso, sin permiso o recién borrado */ }
    }
  }
  return libros
}

module.exports = { listarCarpeta, seSolapan, idSeguro, nombreSeguro, rutaDentro, sePuedeAbrir, comprobarLibro }
