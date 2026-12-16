export const extSegura = (e) => (/^[a-z0-9]{1,8}$/i.test(e || '') ? e.toLowerCase() : 'bin')

/** Nombre legible para el archivo: «Título - Autor». */
export function nombreArchivo({ titulo, autor, extension }) {
  const primero = String(autor || '').split(/[;,]/)[0].trim()
  const nombre = [String(titulo || '').trim().slice(0, 90).trim() || 'ebook', primero.slice(0, 40).trim()].filter(Boolean).join(' - ')
  return { nombre: nombre.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_'), extension: extSegura(extension) }
}

export const tamanoTexto = (n) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(1)} GB`)

/** ¿La versión `a` es posterior a `b`? Compara números: 1.10.0 > 1.9.2. */
export function versionMayor(a, b) {
  const [x, y] = [a, b].map((v) => String(v).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0))
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}

const plano = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Filtra por título o autor sin distinguir acentos y ordena: 'reciente' | 'titulo' | 'autor'. */
export function ordenarLibros(libros, { texto = '', orden = 'reciente' } = {}) {
  const palabras = plano(texto).split(/\s+/).filter(Boolean)
  const lista = libros.filter((l) => palabras.every((p) => plano(`${l.titulo} ${l.autor}`).includes(p)))
  const por = { titulo: (a, b) => a.titulo.localeCompare(b.titulo), autor: (a, b) => (a.autor || '￿').localeCompare(b.autor || '￿') || a.titulo.localeCompare(b.titulo) }
  return lista.sort(por[orden] || ((a, b) => b.saved - a.saved))
}
