// Reglas de archivos de la biblioteca: las mismas que LibrosPlugin.java.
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

module.exports = { idSeguro, nombreSeguro, rutaDentro, sePuedeAbrir, comprobarLibro }
