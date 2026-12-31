// Peticiones de búsqueda a los repositorios. Los libros se descargan con el plugin nativo Libros (archivos.js).
// - Con Tor activado (solo en la app Android): pasan por Orbot (SOCKS5 127.0.0.1:9050) con el plugin nativo TorHttp.
// - En la app de Windows: todo pasa por TorHttp (proceso principal de Electron), con o sin Tor.
// - Sin Tor, en la app: HTTP nativo de Capacitor (sin CORS).
// - En la web: fetch normal; los sitios sin CORS fallan y se avisa de que es «solo en la app Android».
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core'
import { guardarPref, leerPref } from './prefs.js'

/** App de Windows: windows/preload.cjs ofrece los mismos plugins que Android. */
export const escritorio = globalThis.escritorio
export const plugin = (nombre) => escritorio?.[nombre] ?? registerPlugin(nombre)
export const TorHttp = plugin('TorHttp')
export const Carpetas = plugin('Carpetas')
export const nativo = () => !!escritorio || Capacitor.isNativePlatform()
export const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'

/** Repositorios con preferencia de Tor propia. 'abiertos' = Project Gutenberg, Open Library e Internet Archive. */
export const FUENTES_TOR = ['abiertos', 'libgen', 'zlib']
export const preferenciasTor = () => {
  const p = leerPref('lit.tor.porFuente', null)
  if (p && typeof p === 'object') return { abiertos: p.abiertos ?? !!(p.libgen && p.zlib), libgen: !!p.libgen, zlib: !!p.zlib }
  const todas = !!leerPref('lit.tor', false)
  return { abiertos: todas, libgen: todas, zlib: todas }
}
export const grupoTor = (fuente) => (fuente === 'libgen' || fuente === 'zlib' ? fuente : 'abiertos')
export const torPara = (fuente) => nativo() && !!preferenciasTor()[grupoTor(fuente)]
export const guardarTor = (p) => {
  guardarPref('lit.tor.porFuente', p)
  guardarPref('lit.tor', Object.values(p).some(Boolean))
}

export async function estadoTor() {
  if (!nativo()) return { disponible: false, instalado: false, listo: false }
  try { return { disponible: true, ...(await TorHttp.estado()) } } catch { return { disponible: true, instalado: false, listo: false } }
}

/** Error previsto: la interfaz traduce el código («E_NET») y añade el detalle si existe. */
export class ErrorApp extends Error {
  constructor(codigo, detalle = '') { super(codigo); this.codigo = codigo; this.detalle = detalle }
}

const formulario = (datos) => {
  if (!datos || typeof datos === 'string') return datos
  const q = new URLSearchParams()
  for (const [k, v] of Array.isArray(datos) ? datos : Object.entries(datos)) q.append(k, v)
  return q.toString()
}

/** pedir(url, { metodo, cabeceras, datos (objeto o pares → formulario), tiempo, tor }) → { status, url, texto } */
export async function pedir(url, { metodo = 'GET', cabeceras = {}, datos, tiempo = 45000, tor = false } = {}) {
  const cuerpo = formulario(datos)
  const cab = { ...cabeceras }
  if (cuerpo && !cab['Content-Type']) cab['Content-Type'] = 'application/x-www-form-urlencoded'
  const sitio = new URL(url).hostname

  if (nativo()) {
    if (!cab['User-Agent']) cab['User-Agent'] = UA
    if (tor || escritorio) {
      const r = await TorHttp.pedir({ url, metodo, cabeceras: cab, cuerpo, binario: false, tiempo, tor }).catch(() => { throw new ErrorApp(tor ? 'E_TOR' : 'E_NET', sitio) })
      return { status: r.status, url: r.url, texto: r.data || '' }
    }
    const r = await CapacitorHttp.request({
      url, method: metodo, headers: cab, data: cuerpo, responseType: 'text', connectTimeout: tiempo, readTimeout: tiempo,
    }).catch(() => { throw new ErrorApp('E_NET', sitio) })
    return { status: r.status, url: r.url || url, texto: typeof r.data === 'string' ? r.data : JSON.stringify(r.data) }
  }
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), tiempo)
  try {
    const r = await fetch(url, { method: metodo, headers: cab, body: cuerpo, signal: ctl.signal })
    return { status: r.status, url: r.url || url, texto: await r.text() }
  } catch {
    throw new ErrorApp('E_NET', sitio)
  } finally { clearTimeout(t) }
}

export function json(r) {
  try { return JSON.parse(r.texto) } catch { return null }
}

/** Detalle corto y neutro de una respuesta inesperada. */
export function describir(r) {
  const t = (r.texto || '').slice(0, 4000).toLowerCase()
  if (t.includes('c_token=') || t.includes('diamwall') || t.includes('just a moment') || t.includes('cf-chl') || [513, 517].includes(r.status)) return 'anti-bot'
  return `HTTP ${r.status}`
}
