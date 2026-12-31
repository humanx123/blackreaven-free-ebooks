// App de Windows: muestra la misma interfaz (dist/) y sustituye los plugins Java de Android.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, session, shell } = require('electron')
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const { connect } = require('node:net')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { promisify } = require('node:util')
const { comprobarLibro, idSeguro, listarCarpeta, nombreSeguro, seSolapan, rutaDentro, sePuedeAbrir } = require('./archivos.cjs')
const kokoro = require('./kokoro.cjs')

const DIST = app.isPackaged ? path.join(__dirname, 'dist') : path.join(__dirname, '..', 'dist')
const base = () => path.join(app.getPath('userData'), 'libros')
let ventana

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])

/** Registra los métodos de un plugin. Los errores viajan como código (E_…) que traduce la interfaz. */
function plugin(nombre, metodos, porDefecto) {
  for (const [m, fn] of Object.entries(metodos)) {
    ipcMain.handle(`${nombre}.${m}`, async (_e, datos = {}) => {
      try { return { valor: await fn(datos) } } catch (e) {
        if (/^(E_|NO_COMPATIBLE)/.test(e?.message)) return { error: e.message }
        return { error: e?.code === 'ENOSPC' ? 'E_SPACE' : e?.code === 'ENOENT' ? 'E_MISSING' : porDefecto }
      }
    })
  }
}

// ------------------------------------------------------------ red y Tor
/** Puerto SOCKS abierto: 9150 = Tor Browser, 9050 = servicio tor. */
async function puertoTor() {
  for (const puerto of [9150, 9050]) {
    const abierto = await new Promise((ok) => {
      const s = connect({ host: '127.0.0.1', port: puerto, timeout: 800 })
      const fin = (v) => { s.destroy(); ok(v) }
      s.once('connect', () => fin(true)).once('error', () => fin(false)).once('timeout', () => fin(false))
    })
    if (abierto) return puerto
  }
  return 0
}

/** Con Tor nunca se recurre a la conexión directa: si no hay puerto, falla. */
async function sesion(tor) {
  if (!tor) return session.fromPartition('red')
  const puerto = await puertoTor()
  if (!puerto) throw new Error('E_TOR')
  const s = session.fromPartition('tor')
  await s.setProxy({ proxyRules: `socks5://127.0.0.1:${puerto}` })
  return s
}

const webSegura = (url) => { if (!/^https?:\/\//i.test(url || '')) throw new Error('E_LINK'); return url }
const torBrowser = () => path.join(app.getPath('desktop'), 'Tor Browser', 'Browser', 'firefox.exe')

plugin('TorHttp', {
  async estado() {
    const listo = !!(await puertoTor())
    return { instalado: listo || fs.existsSync(torBrowser()), listo }
  },
  async iniciar() { if (await shell.openPath(torBrowser())) throw new Error('E_TOR') },
  instalar: () => shell.openExternal('https://www.torproject.org/download/'),
  async pedir({ url, metodo, cabeceras, cuerpo, tiempo = 60000, tor }) {
    const r = await (await sesion(tor)).fetch(webSegura(url), { method: metodo, headers: cabeceras, body: cuerpo || undefined, credentials: 'omit', signal: AbortSignal.timeout(tiempo) })
    return { status: r.status, url: r.url || url, data: await r.text() }
  },
}, 'E_NET')

// ------------------------------------------------------------ biblioteca
const activas = new Map()

async function destino({ id, nombre, extension }) {
  const carpeta = path.join(base(), idSeguro(id))
  await fsp.mkdir(carpeta, { recursive: true })
  return path.join(carpeta, nombreSeguro(nombre, extension))
}
const describir = async (ruta) => ({ archivo: `${path.basename(path.dirname(ruta))}/${path.basename(ruta)}`, tamano: (await fsp.stat(ruta)).size })
async function guardado(archivo) {
  const ruta = rutaDentro(base(), archivo)
  await fsp.access(ruta)
  return ruta
}

/** `previo` y `total`: para descargas de varios archivos con un solo progreso. */
async function descargar({ id, url, tor, cabeceras, previo = 0, total: conjunto }, parcial, ctl) {
  let reloj
  const espera = () => { clearTimeout(reloj); reloj = setTimeout(() => ctl.abort(), 90000) }
  espera()
  try {
    const r = await (await sesion(tor)).fetch(webSegura(url), { headers: cabeceras, credentials: 'omit', signal: ctl.signal })
    if (!r.ok) throw new Error(`E_HTTP:${r.status}`)
    const total = r.headers.get('content-encoding') ? 0 : Number(r.headers.get('content-length')) || 0
    const salida = await fsp.open(parcial, 'w')
    let recibido = 0, avisado = 0
    try {
      for await (const trozo of r.body) {
        espera()
        await salida.write(trozo)
        recibido += trozo.length
        if (Date.now() - avisado > 250) { avisado = Date.now(); ventana?.webContents.send('progreso', { id, recibido: previo + recibido, total: conjunto || total }) }
      }
    } finally { await salida.close() }
    if (recibido < total) throw new Error('E_NET')
  } finally { clearTimeout(reloj) }
}

async function comprobar(parcial, extension) {
  const f = await fsp.open(parcial)
  try {
    const { buffer, bytesRead } = await f.read(Buffer.alloc(1024), 0, 1024, 0)
    comprobarLibro(buffer.subarray(0, bytesRead), (await f.stat()).size, extension || '')
  } finally { await f.close() }
}

/** Deja los archivos en el portapapeles, listos para pegar en un chat, un correo o una carpeta. */
async function copiarArchivos(archivos) {
  const rutas = await Promise.all(archivos.map(guardado))
  if (!rutas.length) throw new Error('E_MISSING')
  await promisify(execFile)('powershell.exe', ['-NoProfile', '-STA', '-Command', 'Set-Clipboard -LiteralPath (ConvertFrom-Json $env:BLACKREAVEN_FILES)'],
    { windowsHide: true, env: { ...process.env, BLACKREAVEN_FILES: JSON.stringify(rutas) } })
}

// ------------------------------------------------------------ carpetas elegidas por la persona
const ajusteCarpetas = () => path.join(app.getPath('userData'), 'carpetas.json')
/** descargas: copias y cuadernos TXT. compartida: lo que sale a la red Blackreaven ('' = ninguna). */
function carpetas() {
  let guardadas = {}
  try { guardadas = JSON.parse(fs.readFileSync(ajusteCarpetas(), 'utf8')) } catch { /* sin ajustes todavía */ }
  return { descargas: guardadas.descargas || path.join(app.getPath('downloads'), 'Blackreaven'), compartida: guardadas.compartida || '' }
}
async function guardarCarpeta(cual, ruta) {
  if (!['descargas', 'compartida'].includes(cual)) throw new Error('E_FOLDER')
  const nuevas = { ...carpetas(), [cual]: ruta }
  if (!ruta) nuevas[cual] = cual === 'descargas' ? path.join(app.getPath('downloads'), 'Blackreaven') : ''
  const { descargas, compartida } = nuevas
  // En la de descargas hay notas personales; y compartir el disco o el perfil entero nunca es lo que se quiere.
  if (compartida && (seSolapan(compartida, descargas) || seSolapan(compartida, app.getPath('userData')) || compartida === path.parse(compartida).root)) throw new Error('E_FOLDER')
  await fsp.writeFile(ajusteCarpetas(), JSON.stringify(nuevas))
  return nuevas
}
const compartida = () => { const c = carpetas().compartida; if (!c) throw new Error('E_MISSING'); return c }

plugin('Carpetas', {
  estado: () => carpetas(),
  async elegir({ cual }) {
    const r = await dialog.showOpenDialog(ventana, { properties: ['openDirectory', 'createDirectory'], defaultPath: carpetas()[cual] || app.getPath('documents') })
    return r.canceled ? carpetas() : guardarCarpeta(cual, r.filePaths[0])
  },
  restaurar: ({ cual }) => guardarCarpeta(cual, ''),
  listar: ({ excluidos = [] }) => (carpetas().compartida ? listarCarpeta(compartida(), excluidos.map((a) => rutaDentro(base(), a))) : []),
  leer: ({ archivo }) => fsp.readFile(rutaDentro(compartida(), archivo)),
}, 'E_OPEN')

/** Escribe en la carpeta de descargas sin pisar copias anteriores. */
async function enDescargas(archivo, escribir) {
  const carpeta = carpetas().descargas
  await fsp.mkdir(carpeta, { recursive: true })
  const { name, ext } = path.parse(archivo)
  for (let n = 0; ; n++) {
    const nombre = `${name}${n ? ` (${n})` : ''}${ext}`
    try { await escribir(path.join(carpeta, nombre)); return { nombre } } catch (e) { if (e.code !== 'EEXIST') throw e }
  }
}

plugin('Libros', {
  async bajar(datos) {
    if (activas.has(datos.id)) throw new Error('E_BUSY')
    const tarea = { ctl: new AbortController(), cancelada: false }
    activas.set(datos.id, tarea)
    let parcial
    try {
      const final = await destino(datos)
      parcial = `${final}.part`
      await descargar(datos, parcial, tarea.ctl)
      await comprobar(parcial, datos.extension)
      await fsp.rename(parcial, final)
      return await describir(final)
    } catch (e) {
      if (parcial) {
        await fsp.rm(parcial, { force: true }).catch(() => {})
        await fsp.rmdir(path.dirname(parcial)).catch(() => {}) // solo si quedó vacía
      }
      if (tarea.cancelada) throw new Error('E_CANCELLED')
      if (/^E_/.test(e.message) || e.code === 'ENOSPC') throw e
      throw new Error(datos.tor ? 'E_TOR' : 'E_NET')
    } finally { activas.delete(datos.id) }
  },
  cancelar({ id }) {
    const tarea = activas.get(id)
    if (tarea) { tarea.cancelada = true; tarea.ctl.abort() }
  },
  async escribir(datos) {
    const final = await destino(datos)
    await fsp.writeFile(`${final}.part`, Buffer.from(datos.datos || '', 'base64'), { flag: datos.inicio ? 'w' : 'a' })
    if (!datos.fin) return undefined
    await fsp.rename(`${final}.part`, final)
    return describir(final)
  },
  borrar: ({ id }) => fsp.rm(path.join(base(), idSeguro(id)), { recursive: true, force: true }),
  async abrir({ archivo }) {
    const ruta = await guardado(archivo)
    if (!sePuedeAbrir(ruta) || await shell.openPath(ruta)) throw new Error('NO_COMPATIBLE_READER')
  },
  leer: async ({ archivo }) => fsp.readFile(await guardado(archivo)),
  async exportar({ archivo }) {
    const ruta = await guardado(archivo)
    return enDescargas(path.basename(ruta), (final) => fsp.copyFile(ruta, final, fs.constants.COPYFILE_EXCL))
  },
  guardarTexto: ({ nombre, texto }) => enDescargas(nombreSeguro(nombre, 'txt'), (final) => fsp.writeFile(final, `\ufeff${texto}`, { flag: 'wx' })),
  compartir: ({ archivo }) => copiarArchivos([archivo]),
  compartirVarios: ({ archivos }) => copiarArchivos(archivos),
}, 'E_OPEN')

plugin('OpenFile', {
  abrirEnlace({ url }) { if (!/^https:\/\//i.test(url || '')) throw new Error('E_LINK'); return shell.openExternal(url) },
  abrirBilletera({ uri }) { if (!/^(bitcoin|monero|ethereum):/i.test(uri || '')) throw new Error('E_LINK'); return shell.openExternal(uri) },
}, 'E_OPEN')

plugin('Kokoro', kokoro({ carpeta: () => path.join(app.getPath('userData'), 'kokoro'), descargar }), 'E_KOKORO')

// ------------------------------------------------------------ ventana
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (ventana?.isMinimized()) ventana.restore(); ventana?.focus() })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    protocol.handle('app', (peticion) => {
      const ruta = path.join(DIST, decodeURIComponent(new URL(peticion.url).pathname))
      return ruta.startsWith(DIST + path.sep) ? net.fetch(pathToFileURL(ruta).href) : new Response(null, { status: 404 })
    })
    Menu.setApplicationMenu(null)
    ventana = new BrowserWindow({
      width: 1080, height: 820, minWidth: 380, minHeight: 560, backgroundColor: '#101018', title: 'Blackreaven', icon: path.join(DIST, 'blackreaven-raven-logo.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
    })
    ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    ventana.webContents.on('will-navigate', (e) => e.preventDefault())
    ventana.on('closed', () => { ventana = null })
    ventana.loadURL('app://blackreaven/index.html')
  })
}
