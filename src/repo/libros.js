// Fuentes de libros. Abiertas: Project Gutenberg y Open Library / Internet Archive. Además Library Genesis y Z-Library (solo Android).
// La contraseña de Z-Library nunca se guarda: solo el id de usuario y la clave de sesión que devuelve el inicio de sesión.
import { leerPref, guardarPref } from './prefs.js'
import { ErrorApp, describir, json, pedir, torPara } from './red.js'

/** Web oficial de Z-Library (inicio de sesión y registro). */
export const ZLIB_OFICIAL = 'https://z-library.sk'

export const AJUSTES_LIBROS = {
  libgen_espejo: 'li',
  zlib_dominios: ['z-lib.gd', 'z-library.ec', 'z-library.sk', '1lib.sk'],
}
export const ajustesLibros = () => ({ ...AJUSTES_LIBROS, ...leerPref('lit.libros', {}) })

export const TEMAS_LIBGEN = [['libros', 'l', 'Libros'], ['ficcion', 'f', 'Ficción'], ['articulos', 'a', 'Artículos'], ['revistas', 'm', 'Revistas'], ['comics', 'c', 'Cómics'], ['normas', 's', 'Normas']]
export const EXTENSIONES = ['', 'pdf', 'epub', 'djvu', 'mobi', 'azw3', 'fb2']
const IDIOMA_EN = { es: 'spanish', en: 'english', pt: 'portuguese', fr: 'french', de: 'german', it: 'italian', ru: 'russian', zh: 'chinese', ca: 'catalan' }
const VARIANTES = {
  es: ['spanish', 'español', 'espanol', 'castellano'], en: ['english'], pt: ['portuguese', 'português', 'portugues'],
  fr: ['french', 'français', 'francais'], de: ['german', 'deutsch'], it: ['italian', 'italiano'], ru: ['russian', 'русский'],
  zh: ['chinese', '中文'], ca: ['catalan', 'català'],
}

const limpio = (t) => String(t || '').replace(/\s+/g, ' ').trim()

// ---------------------------------------------------------------------------
// Library Genesis
// ---------------------------------------------------------------------------
const baseLibgen = () => `https://libgen.${String(ajustesLibros().libgen_espejo || 'li').replace(/^\.+/, '').trim()}`

/** buscarLibgen(q, { modo: todo|titulo|autor, temas, pagina, extension, idioma, anio }) */
export async function buscarLibgen(q, { modo = 'todo', temas = ['libros'], pagina = 1, extension = '', idioma = '', anio = '' } = {}) {
  q = limpio(q)
  if (q.length < 3) throw new ErrorApp('E_SHORT', '3')
  const base = baseLibgen()
  const p = new URLSearchParams({ req: q })
  for (const c of { titulo: ['t'], autor: ['a'] }[modo] || ['t', 'a', 's', 'y', 'p', 'i']) p.append('columns[]', c)
  for (const o of ['f', 'e', 's', 'a', 'p', 'w']) p.append('objects[]', o)
  const codigos = TEMAS_LIBGEN.filter(([id]) => temas.includes(id)).map(([, c]) => c)
  for (const t of codigos.length ? codigos : ['l']) p.append('topics[]', t)
  p.set('filesuns', 'all'); p.set('res', '50'); p.set('page', String(Math.max(1, Math.min(50, pagina))))
  const r = await pedir(`${base}/index.php?${p}`, { cabeceras: { Cookie: 'covers=on' }, tiempo: 40000, tor: torPara('libgen') })
  if (r.status >= 400 || !r.texto.includes('tablelibgen')) {
    if (r.status < 400 && /no files were found|nothing found|0 files/i.test(r.texto)) return { libros: [], hayMas: false }
    throw new ErrorApp('E_SITE', `${new URL(base).hostname} · ${describir(r)}`)
  }
  const doc = new DOMParser().parseFromString(r.texto, 'text/html')
  const tabla = doc.getElementById('tablelibgen')
  const filas = [...(tabla?.querySelectorAll('tbody tr, tr') || [])]
  const vistos = new Set()
  const libros = []
  for (const fila of filas) {
    const tds = [...fila.children].filter((x) => x.tagName === 'TD')
    if (tds.length < 9) continue
    const o = tds.length - 9 // columna de portada opcional
    const celdaTitulo = tds[o].cloneNode(true)
    celdaTitulo.querySelectorAll('i, .badge, span.badge').forEach((x) => x.remove())
    const enlaces = [...celdaTitulo.querySelectorAll('a[href]')].filter((a) => /edition\.php|book\/index\.php|file\.php|ads\.php/.test(a.getAttribute('href')))
    const titulo = limpio(enlaces.map((a) => a.textContent).sort((a, b) => b.length - a.length)[0] || celdaTitulo.textContent)
    const espejos = [...tds[o + 8].querySelectorAll('a[href]')].map((a) => new URL(a.getAttribute('href'), base).href)
    const md5 = (espejos.map((u) => (u.match(/md5=([0-9a-f]{32})/i) || u.match(/\/([0-9a-f]{32})(?:[?/]|$)/i) || [])[1]).find(Boolean) || '').toLowerCase()
    if (!titulo || !md5 || vistos.has(md5)) continue
    const img = o ? tds[0].querySelector('img[src]') : null
    const libro = {
      id: md5, fuente: 'libgen', md5, titulo: titulo.slice(0, 500), autor: limpio(tds[o + 1].textContent).slice(0, 400),
      editorial: limpio(tds[o + 2].textContent).slice(0, 200), anio: limpio(tds[o + 3].textContent).slice(0, 10),
      idioma: limpio(tds[o + 4].textContent).slice(0, 40), paginas: limpio(tds[o + 5].textContent).slice(0, 20),
      tamano: limpio(tds[o + 6].textContent).slice(0, 20), extension: limpio(tds[o + 7].textContent).toLowerCase().slice(0, 10),
      portada: img && /covers/.test(img.getAttribute('src')) ? new URL(img.getAttribute('src'), base).href.replace('_small', '') : '',
    }
    if (extension && libro.extension !== extension) continue
    if (anio && !libro.anio.includes(anio)) continue
    if (idioma && !(VARIANTES[idioma] || [idioma]).some((v) => libro.idioma.toLowerCase().includes(v))) continue
    vistos.add(md5)
    libros.push(libro)
  }
  return { libros, hayMas: filas.length >= 25 }
}

// ---------------------------------------------------------------------------
// Catálogos abiertos: libros de dominio público o de acceso libre
// ---------------------------------------------------------------------------
const IDIOMA_OL = { es: 'spa', en: 'eng', pt: 'por', fr: 'fre', de: 'ger', it: 'ita', ru: 'rus', zh: 'chi', ca: 'cat' }
/** ¿`texto` («Spanish», «Español», «spa»…) nombra el idioma `codigo`? */
export const esIdioma = (codigo, texto) => { const x = String(texto || '').toLowerCase(); return x === IDIOMA_OL[codigo] || (VARIANTES[codigo] || []).some((v) => x.includes(v)) }

/** Project Gutenberg (catálogo OPDS oficial). Cada resultado trae sus formatos en `opciones`. */
export async function buscarGutenberg(q, { modo = 'todo', idioma = '', pagina = 1 } = {}) {
  q = limpio(q)
  if (q.length < 2) throw new ErrorApp('E_SHORT', '2')
  const prefijo = { titulo: 't.', autor: 'a.' }[modo] || ''
  const consulta = [idioma && `l.${idioma}`, ...q.split(' ').map((x) => prefijo + x)].filter(Boolean).join(' ')
  const p = new URLSearchParams({ query: consulta, start_index: String((pagina - 1) * 25 + 1) })
  const r = await pedir(`https://www.gutenberg.org/ebooks/search.opds/?${p}`, { tor: torPara('gutenberg') })
  const doc = r.status < 400 ? new DOMParser().parseFromString(r.texto, 'text/xml') : null
  if (!doc?.getElementsByTagName('feed').length) throw new ErrorApp('E_SITE', `gutenberg.org · ${describir(r)}`)
  const texto = (e, nombre) => limpio(e.getElementsByTagName(nombre)[0]?.textContent)
  const entradas = [...doc.getElementsByTagName('entry')]
  const libros = entradas.map((e) => {
    const num = (texto(e, 'id').match(/\/ebooks\/(\d+)\.opds/) || [])[1]
    if (!num) return null
    const [, titulo, lengua] = texto(e, 'title').match(/^(.*?)(?: \(([A-Z][a-z]+)\))?$/) || []
    const enlace = (tipo) => `https://www.gutenberg.org/ebooks/${num}.${tipo}`
    return {
      id: `pg-${num}`, fuente: 'gutenberg', titulo: titulo.slice(0, 500), autor: texto(e, 'content').slice(0, 400), anio: '', idioma: lengua || 'English',
      portada: `https://www.gutenberg.org/cache/epub/${num}/pg${num}.cover.medium.jpg`, pagina: `https://www.gutenberg.org/ebooks/${num}`,
      opciones: [{ extension: 'epub', url: enlace('epub3.images') }, { extension: 'mobi', etiqueta: 'Kindle', url: enlace('kf8.images') }, { extension: 'txt', url: enlace('txt.utf-8') }],
    }
  }).filter(Boolean)
  return { libros, hayMas: entradas.length >= 25 }
}

/** Open Library, solo obras con copia de lectura pública en Internet Archive. Los formatos se piden aparte (formatosArchive). */
export async function buscarOpenLibrary(q, { modo = 'todo', idioma = '', anio = '', pagina = 1 } = {}) {
  q = limpio(q)
  if (q.length < 2) throw new ErrorApp('E_SHORT', '2')
  const params = new URLSearchParams({
    q: [q, 'ebook_access:public', idioma && `language:${IDIOMA_OL[idioma]}`, /^\d{4}$/.test(anio) && `publish_year:${anio}`].filter(Boolean).join(' '),
    fields: 'key,title,author_name,first_publish_year,cover_i,ia,availability,language,publisher', limit: '25', page: String(pagina),
  })
  if (modo === 'titulo') { params.set('title', q); params.set('q', params.get('q').slice(q.length + 1)) }
  if (modo === 'autor') { params.set('author', q); params.set('q', params.get('q').slice(q.length + 1)) }
  const r = await pedir(`https://openlibrary.org/search.json?${params}`, { cabeceras: { Accept: 'application/json' }, tor: torPara('openlibrary') })
  const data = r.status < 400 ? json(r) : null
  if (!data) throw new ErrorApp('E_SITE', `openlibrary.org · ${describir(r)}`)
  const libros = (data.docs || []).map((d) => {
    const ids = [...new Set([d.availability?.identifier, ...[].concat(d.ia || [])].filter(Boolean))]
    const lenguas = [].concat(d.language || [])
    return {
      id: `ol-${String(d.key || '').replace(/\W+/g, '-')}`, fuente: 'openlibrary', iaIds: ids.slice(0, 4), titulo: limpio(d.title).slice(0, 500),
      autor: limpio([].concat(d.author_name || []).join('; ')).slice(0, 400), anio: String(d.first_publish_year || ''),
      editorial: limpio([].concat(d.publisher || [])[0]).slice(0, 200),
      idioma: idioma ? IDIOMA_OL[idioma] : lenguas.length === 1 ? lenguas[0] : '', portada: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
      pagina: ids[0] ? `https://archive.org/details/${encodeURIComponent(ids[0])}` : `https://openlibrary.org${d.key}`,
    }
  }).filter((b) => b.titulo && b.iaIds.length)
  return { libros, hayMas: Number(data.num_found || 0) > pagina * 25 }
}

const ORDEN_FORMATO = ['epub', 'pdf', 'mobi', 'azw3', 'fb2', 'djvu', 'txt']

/** Archivos públicos de la primera copia de Internet Archive que los tenga. */
export async function formatosArchive(ids) {
  for (const id of ids) {
    if (!/^[\w.-]{1,200}$/.test(id)) continue
    const r = await pedir(`https://archive.org/metadata/${encodeURIComponent(id)}`, { cabeceras: { Accept: 'application/json' }, tor: torPara('openlibrary') })
    const archivos = (json(r)?.files || []).map((f) => ({
      nombre: String(f.name || ''), extension: String(f.name || '').split('.').pop().toLowerCase(), tamano: Number(f.size || 0), privado: f.private === 'true' || f.private === true,
    })).filter((f) => !f.privado && f.tamano > 0 && ORDEN_FORMATO.includes(f.extension) && !/_text\.pdf$|_meta\.txt$/i.test(f.nombre))
    if (!archivos.length) continue
    return archivos.sort((a, b) => ORDEN_FORMATO.indexOf(a.extension) - ORDEN_FORMATO.indexOf(b.extension) || b.tamano - a.tamano).slice(0, 8)
      .map((f) => ({ ...f, url: `https://archive.org/download/${encodeURIComponent(id)}/${f.nombre.split('/').map(encodeURIComponent).join('/')}` }))
  }
  return []
}

/** Enlace directo de LibGen por md5: ads.php → get.php?md5=…&key=… */
export async function enlaceLibgen(md5) {
  if (!/^[0-9a-f]{32}$/i.test(md5 || '')) throw new ErrorApp('E_LINK')
  const base = baseLibgen()
  const r = await pedir(`${base}/ads.php?md5=${md5}`, { tiempo: 40000, tor: torPara('libgen') })
  if (r.status >= 400) throw new ErrorApp('E_SITE', `${new URL(base).hostname} · ${describir(r)}`)
  const m = r.texto.match(/href=["']([^"']*get\.php\?md5=[0-9a-f]{32}[^"']*key=[^"'&]+[^"']*)["']/i)
  if (!m) throw new ErrorApp('E_LINK')
  return new URL(m[1].replace(/&amp;/g, '&'), base).href
}

// ---------------------------------------------------------------------------
// Z-Library
// ---------------------------------------------------------------------------
const ORDEN_Z = { relevancia: 'bestmatch', populares: 'popular', recientes: 'date_created', anio: 'year', titulo: 'titleA' }
const dominiosZ = () => (ajustesLibros().zlib_dominios || []).map((d) => String(d).trim().replace(/\/+$/, '')).filter(Boolean).map((d) => (d.startsWith('http') ? d : `https://${d}`))
export const sesionZ = () => leerPref('lit.zlib', null)
export const conectadoZ = () => !!(sesionZ()?.userid && sesionZ()?.userkey)

function cabecerasZ(conSesion = true) {
  const h = { Accept: 'application/json', source: 'android' }
  const s = sesionZ()
  if (conSesion && s?.userid && s?.userkey) {
    h['remix-userid'] = String(s.userid); h['remix-userkey'] = s.userkey
    h.Cookie = `remix_userid=${s.userid}; remix_userkey=${s.userkey}`
  }
  return h
}

async function peticionZ(metodo, ruta, datos, conSesion = true) {
  const errores = []
  const doms = dominiosZ()
  for (const base of doms) {
    const host = new URL(base).hostname
    let r
    try {
      r = await pedir(base + ruta + (metodo === 'GET' && datos ? `?${new URLSearchParams(datos)}` : ''), { metodo, datos: metodo === 'POST' ? datos : undefined, cabeceras: cabecerasZ(conSesion), tiempo: 40000, tor: torPara('zlib') })
    } catch (e) {
      if (e.codigo === 'E_TOR') throw e
      errores.push(host); continue
    }
    const j = json(r)
    if (!j) { errores.push(`${host}: ${describir(r)}`); continue }
    if ([1, true, '1'].includes(j.success)) return { j, base, r }
    const msg = String(j.error || describir(r))
    if (/invalid credentials|please login|not logged/i.test(msg)) throw new ErrorApp(conSesion ? 'E_SESSION' : 'E_CREDENTIALS')
    if (r.status < 500 && !/access denied/i.test(msg)) throw new ErrorApp('E_SITE', `${host} · ${msg}`)
    errores.push(`${host}: ${msg}`)
  }
  throw new ErrorApp('E_SITE', errores[0] || 'Z-Library')
}

export async function entrarZ(correo, contrasena) {
  const { j, base } = await peticionZ('POST', '/eapi/user/login', { email: correo.trim(), password: contrasena }, false)
  const u = j.user || {}
  const userkey = u.remix_userkey || u.remix_user_key
  if (!u.id || !userkey) throw new ErrorApp('E_CREDENTIALS')
  guardarPref('lit.zlib', { userid: String(u.id), userkey: String(userkey), nombre: u.name || '' })
  return { dominio: base, ...(await cuotaZ().catch(() => ({}))) }
}
export const salirZ = () => guardarPref('lit.zlib', null)

export async function cuotaZ() {
  if (!conectadoZ()) return { conectado: false }
  const { j } = await peticionZ('GET', '/eapi/user/profile')
  const u = j.user || {}
  const hoy = Number(u.downloads_today || 0); const limite = Number(u.downloads_limit || 0)
  return { conectado: true, nombre: u.name || '', hoy, limite, restantes: Math.max(0, limite - hoy) }
}

export async function buscarZlib(q, { modo = 'todo', extension = '', idioma = '', orden = 'relevancia', pagina = 1, anio = '' } = {}) {
  q = limpio(q)
  if (q.length < 2) throw new ErrorApp('E_SHORT', '2')
  const datos = [['message', q], ['page', String(Math.max(1, Math.min(100, pagina)))], ['limit', '50']]
  if (extension) datos.push(['extensions[]', extension])
  if (idioma) datos.push(['languages[]', IDIOMA_EN[idioma] || idioma])
  if (ORDEN_Z[orden]) datos.push(['order', ORDEN_Z[orden]])
  if (/^\d{4}$/.test(anio)) datos.push(['yearFrom', anio], ['yearTo', anio])
  const { j, base } = await peticionZ('POST', '/eapi/book/search', datos)
  let res = (j.books || []).map((b) => {
    const id = String(b.id || ''); const hash = String(b.hash || '')
    if (!/^\d+$/.test(id) || !/^[0-9a-zA-Z]+$/.test(hash)) return null
    const anioB = String(b.year || '').trim()
    let portada = b.cover || ''
    if (portada.startsWith('/')) portada = portada.includes('not-exists') ? '' : base + portada
    const md5 = String(b.md5 || '').toLowerCase()
    return {
      id: /^[0-9a-f]{32}$/.test(md5) ? md5 : id, fuente: 'zlib', zid: id, zhash: hash, md5: /^[0-9a-f]{32}$/.test(md5) ? md5 : '',
      titulo: limpio(b.title).slice(0, 500) || `Book ${id}`, autor: limpio(b.author).slice(0, 400), 
      editorial: limpio(b.publisher).slice(0, 200), anio: ['0', 'None'].includes(anioB) ? '' : anioB.slice(0, 10),
      idioma: limpio(b.language).slice(0, 40), paginas: b.pages ? String(b.pages) : '', extension: String(b.extension || '').toLowerCase(),
      tamano: String(b.filesizeString || b.filesize || ''), portada, pagina: b.href ? (b.href.startsWith('/') ? base + b.href : b.href) : '',
    }
  }).filter(Boolean)
  const claves = (q.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [])
  if (modo === 'autor' && claves.length) res = res.filter((x) => claves.every((k) => x.autor.toLowerCase().includes(k))).length ? res.filter((x) => claves.every((k) => x.autor.toLowerCase().includes(k))) : res
  if (modo === 'titulo' && claves.length) res = res.filter((x) => claves.every((k) => x.titulo.toLowerCase().includes(k))).length ? res.filter((x) => claves.every((k) => x.titulo.toLowerCase().includes(k))) : res
  const total = Number(j.pagination?.total_pages || 0)
  return { libros: res, hayMas: total ? pagina < total : res.length >= 50 }
}

/** Con sesión: enlace de Z-Library (cuenta en su límite diario). Sin sesión o si falla: LibGen por md5. */
export async function enlaceLibro(libro) {
  if (libro.url) return { url: libro.url, fuente: libro.fuente }
  if (libro.fuente === 'libgen') return { url: await enlaceLibgen(libro.md5), fuente: 'libgen' }
  let error = new ErrorApp('E_NEEDS_LOGIN')
  if (conectadoZ()) {
    try {
      const { j, base } = await peticionZ('GET', `/eapi/book/${libro.zid}/${encodeURIComponent(libro.zhash)}/file`)
      const url = j.file?.downloadLink || j.downloadLink || j.url
      if (url) return { url: url.startsWith('/') ? base + url : url, fuente: 'zlib' }
      error = new ErrorApp('E_QUOTA')
    } catch (e) { error = e }
  }
  if (libro.md5) {
    try { return { url: await enlaceLibgen(libro.md5), fuente: 'libgen' } } catch { /* se informa del primer error */ }
  }
  throw error
}
