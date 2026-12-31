// Lector de las apps de Windows y Android: convierte un libro en capítulos de bloques (título, párrafo o imagen) partidos en frases.
// Solo se extraen texto e imágenes incrustadas: el HTML del libro nunca se inserta en la app.
const FORMATOS = new Set(['epub', 'mobi', 'azw', 'azw3', 'fb2', 'pdf', 'txt', 'html', 'htm'])
export const seLee = (ficha) => FORMATOS.has(ficha.extension)

const MAX_FRASE = 320 // la voz tarda lo que mide la frase: las muy largas se parten
const ABREVIATURA = /(?:^|[\s(«"“¿¡—-])(?:\p{Lu}|[DS]ra?|Srta|[Uu]ds?|Mrs?|Ms|St|Prof|Lic|Ing|[Pp]ágs?|[Nn]úm|[Vv]ol|[Cc]ap|[Ff]ig|pp?|vs)\.\s*$/u

export function frasesDe(texto, idioma = 'es') {
  let partidor
  try { partidor = new Intl.Segmenter(idioma, { granularity: 'sentence' }) } catch { partidor = new Intl.Segmenter('es', { granularity: 'sentence' }) }
  const frases = []
  let resto = ''
  for (const { segment } of partidor.segment(texto)) {
    resto += segment
    if (!ABREVIATURA.test(resto)) { frases.push(resto.trim()); resto = '' }
  }
  if (resto.trim()) frases.push(resto.trim())
  return frases.filter(Boolean).flatMap((f) => {
    const trozos = []
    while (f.length > MAX_FRASE) {
      const inicio = f.slice(0, MAX_FRASE)
      const corte = [/^.*[;:—,，、；：](?=.)/su, /^.*\s/su].map((r) => inicio.match(r)?.[0].length || 0).find((n) => n > 80) || MAX_FRASE
      trozos.push(f.slice(0, corte).trim())
      f = f.slice(corte).trim()
    }
    return [...trozos, f]
  })
}

const BLOQUE = /^(address|article|aside|blockquote|body|br|center|dd|div|dl|dt|figcaption|figure|footer|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|tbody|td|th|thead|title|tr|ul)$/
const OMITIR = /^(head|noscript|rp|rt|script|style|template)$/

/** Recorre el documento. `anclas` (nodo → claves del índice) indica qué frases hay que localizar. */
export function hojaDe(raiz, idioma, anclas = new Map()) {
  const bloques = [], marcas = {}
  let texto = '', total = 0
  const cortar = (tipo) => {
    const frases = frasesDe(texto.replace(/\s+/g, ' ').trim(), idioma)
    texto = ''
    if (!frases.length) return
    bloques.push({ tipo, frases, desde: total })
    total += frases.length
  }
  const ver = (nodo, tipo) => {
    if (nodo.nodeType === 3 || nodo.nodeType === 4) { texto += nodo.data; return }
    if (nodo.nodeType !== 1) return
    const nombre = nodo.localName.toLowerCase()
    if (OMITIR.test(nombre)) return
    const claves = anclas.get(nodo)
    if (claves) { cortar(tipo); for (const k of claves) marcas[k] = total }
    if (nombre === 'img' || nombre === 'image') {
      const src = nodo.getAttribute('src') || nodo.getAttribute('href') || nodo.getAttribute('xlink:href') || ''
      if (/^(blob:|data:image\/)/.test(src)) { cortar(tipo); bloques.push({ tipo: 'img', src, alt: nodo.getAttribute('alt') || '', frases: [], desde: total }) } // nada de imágenes remotas: delatarían la lectura
      return
    }
    const propio = /^h[1-6]$/.test(nombre) ? 'h' : tipo
    const esBloque = BLOQUE.test(nombre)
    if (esBloque) cortar(tipo)
    for (const hijo of nodo.childNodes) ver(hijo, propio)
    if (esBloque) cortar(propio)
  }
  ver(raiz, 'p')
  cortar('p')
  return { bloques, marcas, frases: bloques.flatMap((b) => b.frases) }
}

const hojaDeParrafos = (parrafos, idioma) => {
  const nodos = parrafos.map((data) => ({ nodeType: 1, localName: 'p', childNodes: [{ nodeType: 3, data }] }))
  return hojaDe({ nodeType: 1, localName: 'body', childNodes: nodos }, idioma)
}

/** Une los renglones de una página PDF en párrafos: por separación vertical o por sangría tras un punto. */
export function parrafosPdf(items) {
  const renglones = []
  let r
  for (const { str, hasEOL, transform, height } of items) {
    if (str.trim() && !r) r = { texto: '', x: transform[4], y: transform[5], alto: height || 10 }
    if (r) r.texto += str
    if (hasEOL && r) { renglones.push(r); r = null }
  }
  if (r) renglones.push(r)
  const parrafos = []
  let previo
  for (const x of renglones) {
    if (/^\s*\d{1,4}\s*$/.test(x.texto)) continue // número de página
    const actual = parrafos.length - 1
    const nuevo = !previo || previo.y - x.y > 1.7 * Math.max(x.alto, previo.alto) || (x.x - previo.x > 0.7 * x.alto && x.x - previo.x < 5 * x.alto && /[.!?:»”"]\s*$/.test(previo.texto))
    if (nuevo) parrafos.push(x.texto)
    else if (/\p{L}[-\u00ad]\s*$/u.test(previo.texto) && /^\p{Ll}/u.test(x.texto)) parrafos[actual] = parrafos[actual].replace(/[-\u00ad]\s*$/, '') + x.texto
    else parrafos[actual] += ` ${x.texto}`
    previo = x
  }
  return parrafos
}

const enGrupos = (lista, n) => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, (i + 1) * n))

function decodificar(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return new TextDecoder('windows-1252').decode(bytes) }
}

async function abrirPdf(bytes) {
  const [pdfjs, { default: worker }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  // legacy: el WebView de muchos teléfonos no tiene las funciones de JavaScript que usa la versión normal
  // shortcut: sin cMaps, algunos PDF antiguos en chino o japonés salen sin texto; copiar pdfjs-dist/cmaps si hace falta
  const tarea = pdfjs.getDocument({ data: bytes })
  const pdf = await tarea.promise
  const idioma = (await pdf.getMetadata().catch(() => null))?.info?.Language
  return {
    idioma, paginas: true, capitulos: pdf.numPages, indice: [],
    async cargar(i) {
      const pagina = await pdf.getPage(i + 1)
      const { items } = await pagina.getTextContent()
      pagina.cleanup()
      return hojaDeParrafos(parrafosPdf(items), idioma)
    },
    cerrar: () => tarea.destroy(),
  }
}

async function abrirEbook(bytes, extension) {
  const { makeBook } = await import('foliate-js/view.js')
  const libro = await makeBook(new File([bytes], `libro.${extension}`))
  const idioma = [libro.metadata?.language].flat()[0] || undefined
  const indice = []
  const anotar = async (entradas, nivel) => {
    for (const { label, href, subitems } of entradas || []) {
      const destino = href ? await Promise.resolve(libro.resolveHref(href)).catch(() => null) : null
      if (destino?.index >= 0) indice.push({ titulo: String(label || '').trim() || '—', nivel, cap: destino.index, ancla: destino.anchor })
      await anotar(subitems, nivel + 1)
    }
  }
  await anotar(libro.toc, 0)
  let anterior
  return {
    idioma, capitulos: libro.sections.length, indice,
    async cargar(i) {
      const seccion = libro.sections[i]
      const url = await seccion.load()
      if (anterior && anterior !== seccion) anterior.unload?.()
      anterior = seccion
      if (!url) return hojaDeParrafos([], idioma)
      const r = await fetch(url)
      const texto = await r.text()
      const xml = /xml/.test(r.headers.get('content-type') || '')
      let doc = new DOMParser().parseFromString(texto, xml ? 'application/xhtml+xml' : 'text/html')
      if (doc.querySelector('parsererror')) doc = new DOMParser().parseFromString(texto, 'text/html')
      const anclas = new Map()
      indice.forEach((e, k) => {
        if (e.cap !== i) return
        let nodo
        try { nodo = e.ancla?.(doc) } catch { /* ancla rota: principio del capítulo */ }
        if (nodo?.nodeType === 1) anclas.set(nodo, [...(anclas.get(nodo) || []), k])
      })
      return hojaDe(doc.body || doc.documentElement, idioma, anclas)
    },
    cerrar: () => libro.destroy?.(),
  }
}

/** → { idioma, capitulos, indice: [{ titulo, nivel, cap }], paginas?, cargar(i) → { bloques, frases, marcas }, cerrar() } */
export async function abrirLectura(bytes, extension) {
  if (extension === 'pdf') return abrirPdf(bytes)
  if (!/^(txt|html?)$/.test(extension)) return abrirEbook(bytes, extension)
  const texto = decodificar(bytes)
  if (extension !== 'txt') {
    const doc = new DOMParser().parseFromString(texto, 'text/html')
    const idioma = doc.documentElement.lang || undefined
    return { idioma, capitulos: 1, indice: [], cargar: async () => hojaDe(doc.body, idioma), cerrar() {} }
  }
  const partes = enGrupos(texto.split(/\r?\n\s*\r?\n/).filter((p) => p.trim()), 80)
  return { capitulos: partes.length, indice: [], cargar: async (i) => hojaDeParrafos(partes[i]), cerrar() {} }
}
