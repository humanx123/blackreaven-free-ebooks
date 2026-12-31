// Catálogo «Blackreaven»: busca en lo que comparten otras copias de la app y baja el libro directamente de ellas (WebRTC con Trystero).
// Sin servidor propio: relays públicos de Nostr presentan a los equipos; ni las búsquedas ni los libros pasan por ellos.
import { esIdioma } from './repo/libros.js'
import { Carpetas, nativo } from './repo/red.js'
import { guardarPref, leerPref } from './repo/prefs.js'
import { leerLibro, leerNativo, listarLibros } from './almacen.js'
import { ordenarLibros, tamanoTexto } from './util.js'

const TOPE = 128 * 1024 * 1024 // shortcut: el libro se arma en memoria; para más tamaño, escribirlo por trozos
const FORMATOS = new Set(['pdf', 'epub', 'mobi', 'azw', 'azw3', 'fb2', 'djvu', 'cbz', 'cbr', 'txt']) // sin HTML: el de un desconocido ejecutaría su código en el navegador
const MAX_POR_PERSONA = 30
const cabe = (l) => FORMATOS.has(l.extension) && l.bytes > 0 && l.bytes <= TOPE

/** A una red abierta no sale lo bajado de LibGen o Z-Library: suele tener derechos de autor. */
const VETADOS = ['libgen', 'zlib']
export const sePuedeCompartir = (f) => !VETADOS.includes(f.origen) && cabe({ extension: f.extension, bytes: f.tamano })

const corto = (v, n) => (typeof v === 'string' ? v.slice(0, n).trim() : '')
/** Lo que responde un desconocido no es de fiar: se queda solo con lo que entendemos. */
export function resultadosLimpios(datos) {
  return (Array.isArray(datos) ? datos : []).slice(0, MAX_POR_PERSONA)
    .map((l) => ({ rid: corto(l?.rid, 200), titulo: corto(l?.titulo, 300), autor: corto(l?.autor, 200), extension: corto(l?.extension, 8), idioma: corto(l?.idioma, 40), anio: corto(l?.anio, 4), editorial: corto(l?.editorial, 200), bytes: Number.isSafeInteger(l?.bytes) ? l.bytes : 0 }))
    .filter((l) => l.rid && l.titulo && cabe(l))
}
/** Mis fichas que cumplen la búsqueda de otra persona. Si el libro no tiene ese dato (idioma, año), el filtro lo descarta. */
export function responder(fichas, consulta) {
  const { modo, extension, idioma, anio } = consulta || {}
  const texto = corto(consulta?.q, 200)
  if (texto.length < 2) return []
  const cumple = (l) => (!extension || l.extension === extension) && (!idioma || esIdioma(idioma, l.idioma)) && (!anio || l.anio === anio)
    && ordenarLibros([{ titulo: modo === 'autor' ? '' : l.titulo, autor: modo === 'titulo' ? '' : l.autor }], { texto }).length > 0
  return ordenarLibros(fichas.filter(cumple), { orden: 'titulo' }).slice(0, MAX_POR_PERSONA)
    .map((l) => ({ rid: l.id, titulo: l.titulo, autor: l.autor, extension: l.extension, idioma: l.idioma || '', anio: l.anio || '', editorial: l.editorial || '', bytes: l.tamano }))
}
/** El mismo libro tiene el mismo id lo tenga quien lo tenga: sale una vez y se reconoce si ya está guardado. */
async function idDe({ titulo, autor, extension, bytes }) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([titulo, autor, extension, bytes])))
  return `br-${[...new Uint8Array(h, 0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}

// ------------------------------------------------------------ conexión (fuera de React: sigue al cambiar de pestaña o abrir el lector)
let estado = { activa: false, gente: 0, error: '' }
const oyentes = new Set()
const poner = (cambio) => { estado = { ...estado, ...cambio }; oyentes.forEach((f) => f()) }
export const verEstado = () => estado
export const alCambiar = (f) => { oyentes.add(f); return () => oyentes.delete(f) }

let sala = null
let canal = null
const recibos = new Map() // ticket → descarga que espero
const envios = new Map() // ticket → { userId, ctl }

export const compartidos = () => leerPref('red.compartidos', [])
export const compartir = (id, si) => guardarPref('red.compartidos', [...compartidos().filter((x) => x !== id), ...(si ? [id] : [])])
export const compartirVarios = (nuevos) => guardarPref('red.compartidos', [...new Set([...compartidos(), ...nuevos])])
/** Lo que hay en la carpeta compartida, salvo las copias de libros que no pueden salir a la red. */
export async function deCarpeta() {
  if (!nativo()) return []
  const libros = await listarLibros()
  const excluidos = libros.filter((l) => VETADOS.includes(l.origen) && l.archivo).map((l) => l.archivo)
  const r = await Carpetas.listar({ excluidos })
  return (r.libros || r).filter(sePuedeCompartir).map((l) => ({ ...l, deCarpeta: true }))
}
let mios = null // { hasta, lista }: cada búsqueda ajena no vuelve a recorrer el disco
export const olvidarMios = () => { mios = null }
function misLibros() {
  if (!mios || mios.hasta < Date.now()) {
    const lista = listarLibros().then(async (libros) => [...libros.filter(sePuedeCompartir), ...await deCarpeta().catch(() => [])])
    lista.catch(olvidarMios)
    mios = { hasta: Date.now() + 15000, lista }
  }
  return mios.lista.then((l) => { const ids = new Set(compartidos()); return l.filter((f) => f.deCarpeta || ids.has(f.id)) })
}
const leerMio = (f) => (f.deCarpeta ? leerNativo(Carpetas, f) : leerLibro(f))

export const reconectar = () => { if (leerPref('red.activa', false)) conectar() }

export async function conectar() {
  if (estado.activa) return
  guardarPref('red.activa', true)
  poner({ activa: true, gente: 0, error: '' })
  let trystero
  try { trystero = await import('trystero') } catch { poner({ activa: false, error: 'E_RELAY' }); return }
  if (!estado.activa || sala) return // se desconectó mientras cargaba
  // identity 'none': identificador nuevo en cada sesión. scale(): con mucha gente no abre una conexión con cada persona.
  const esta = trystero.joinRoom({ appId: 'humanx123/blackreaven-1', identity: 'none', maxReceiveBytes: TOPE, use: [trystero.scale()] }, 'libros')
  sala = esta
  canal = { buscar: sala.makeAction('buscar', { kind: 'request' }), pedir: sala.makeAction('pedir', { kind: 'request' }), libro: sala.makeAction('libro'), cancelar: sala.makeAction('cancelar') }

  const contar = () => { if (sala === esta) poner({ gente: Object.keys(esta.getUsers()).length, error: '' }) }
  sala.onUserJoin(contar)
  sala.onUserLeave(({ userId }) => {
    contar()
    for (const r of recibos.values()) if (r.de === userId) r.mal(new Error('E_PEER'))
  })
  sala.onError((e) => {
    const error = { 'peer-connect-failed': 'E_PEER_BLOCKED', 'relay-failed': 'E_RELAY' }[e.code]
    if (error && !estado.gente) poner({ error })
  })

  // Quien comparte: solo sale lo marcado y lo que hay en la carpeta compartida.
  canal.buscar.onRequest(async (consulta) => responder(await misLibros(), consulta))
  canal.pedir.onRequest(async (datos, { userId }) => {
    const { rid, ticket } = datos || {}
    const ficha = (await misLibros()).find((l) => l.id === rid)
    if (!ficha) return 'E_PEER_GONE'
    if (typeof ticket !== 'string' || envios.has(ticket) || envios.size >= 4 || [...envios.values()].filter((e) => e.userId === userId).length >= 2) return 'E_PEER_BUSY'
    const ctl = new AbortController()
    envios.set(ticket, { userId, ctl })
    leerMio(ficha).then((bytes) => canal.libro.send(bytes, { target: userId, metadata: { ticket }, signal: ctl.signal }))
      .catch(() => {}) // quien recibe ve el corte por su lado
      .finally(() => envios.delete(ticket))
    return ''
  })
  canal.cancelar.onMessage((ticket, { userId }) => { const e = envios.get(ticket); if (e?.userId === userId) e.ctl.abort() })

  // Quien recibe: solo entra lo que pedí, de quien lo pedí y con el tamaño anunciado.
  const mio = ({ metadata, userId }) => { const r = recibos.get(metadata?.ticket); return r?.de === userId ? r : null }
  canal.libro.onReceive((c) => mio(c)?.bytes === c.byteLength)
  canal.libro.onReceiveProgress((parte, c) => mio(c)?.avance(parte))
  canal.libro.onMessage((datos, c) => mio(c)?.ok(datos))
}

export async function desconectar() {
  guardarPref('red.activa', false)
  const vieja = sala
  sala = canal = null
  for (const r of recibos.values()) r.mal(new Error('E_CANCELLED'))
  for (const e of envios.values()) e.ctl.abort()
  await vieja?.leave()
  poner({ activa: false, gente: 0, error: '' })
}

// ------------------------------------------------------------ búsqueda y descarga
export async function buscarBlackreaven(q, { modo, extension, idioma, anio }) {
  if (!canal) throw new Error('E_NET_OFF')
  const respuestas = await canal.buscar.requestMany({ q, modo, extension, idioma, anio }, { targets: Object.keys(sala.getUsers()), timeoutMs: 5000 })
  const libros = await Promise.all(respuestas.filter((r) => r.status === 'fulfilled').flatMap((r) => resultadosLimpios(r.value).map(async (l) => (
    { ...l, id: await idDe(l), de: r.userId, fuente: 'blackreaven', tamano: tamanoTexto(l.bytes) }))))
  return { libros, hayMas: false }
}

let cola = Promise.resolve()
const cancelados = new Set()
/** Baja de uno en uno. Devuelve los bytes del libro. */
export function bajarDeRed(libro, alAvanzar) {
  cancelados.delete(libro.id)
  const turno = cola.then(() => recibir(libro, alAvanzar))
  cola = turno.catch(() => {})
  return turno
}

async function recibir({ id, rid, de, bytes }, alAvanzar) {
  if (cancelados.delete(id)) throw new Error('E_CANCELLED')
  const ticket = crypto.randomUUID()
  let reloj
  try {
    return await new Promise((ok, mal) => {
      const vigilar = () => { clearTimeout(reloj); reloj = setTimeout(() => mal(new Error('E_PEER')), 60000) }
      recibos.set(ticket, { id, de, bytes, ok, mal, avance: (parte) => { vigilar(); alAvanzar(Math.round(parte * bytes), bytes) } })
      vigilar()
      if (!canal) { mal(new Error('E_NET_OFF')); return }
      canal.pedir.request({ rid, ticket }, { target: de, timeoutMs: 30000 })
        .then((no) => { if (no) mal(new Error(no === 'E_PEER_GONE' ? no : 'E_PEER_BUSY')) }, () => mal(new Error('E_PEER')))
    })
  } finally { clearTimeout(reloj); recibos.delete(ticket) }
}

export function cancelarDeRed(id) {
  for (const [ticket, r] of recibos) if (r.id === id) {
    canal?.cancelar.send(ticket, { target: r.de }).catch(() => {})
    r.mal(new Error('E_CANCELLED'))
    return
  }
  cancelados.add(id)
}
