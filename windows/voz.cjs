// Voces de un servidor propio (Qwen3-TTS, Kokoro-FastAPI… con la API /v1/audio de OpenAI) en una VM, por un túnel SSH.
// La conexión (usuario@ip, puerto y ruta de la llave) se escribe en Ajustes y se guarda solo en este equipo.
const { spawn } = require('node:child_process')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')

const PUERTO = 18880 // distinto del 8880 del servicio, por si otra app ya tiene su propio túnel en ese puerto
const API = `http://127.0.0.1:${PUERTO}`
let tunel, conectando, archivo

/** Nada que ssh pueda leer como opción (-oProxyCommand=…). */
function revisarServidor({ host, port, key } = {}) {
  const puerto = Number(port || 22)
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9.-]*$/.test(host || '') || !Number.isInteger(puerto) || puerto < 1 || puerto > 65535) throw new Error('E_VOICE_CFG')
  return { host, puerto, llave: String(key || '') }
}

const argumentos = ({ host, puerto, llave }) => ['-N', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=30', '-o', 'StrictHostKeyChecking=accept-new',
  '-p', String(puerto), ...(llave ? ['-i', llave] : []), '-L', `127.0.0.1:${PUERTO}:127.0.0.1:8880`, host]

async function servidor() {
  let texto
  try { texto = await fs.readFile(archivo, 'utf8') } catch { return null }
  try { return revisarServidor(JSON.parse(texto)) } catch { throw new Error('E_VOICE_CFG') }
}

const responde = () => fetch(`${API}/health`, { signal: AbortSignal.timeout(2500) }).then((r) => r.ok, () => false)

async function abrirTunel(s) {
  if (await responde()) return
  cerrar()
  const p = spawn('ssh', argumentos(s), { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
  tunel = p
  let salida = '', cerrado = false
  p.stderr.on('data', (d) => { salida = (salida + d).slice(-2000) })
  p.on('error', () => { cerrado = true }).on('exit', () => { cerrado = true })
  for (let i = 0; i < 40 && !cerrado; i++) {
    if (await responde()) return
    await new Promise((r) => setTimeout(r, 500))
  }
  p.kill()
  throw new Error(/permission denied/i.test(salida) ? 'E_VOICE_KEY' : cerrado ? 'E_VOICE_NET' : 'E_VOICE')
}

const conectar = (s) => (conectando ||= abrirTunel(s).finally(() => { conectando = null }))
function cerrar() { tunel?.kill(); tunel = null }

/** Antes de cambiar de servidor: que no responda todavía el túnel del anterior. */
async function desconectar() {
  const p = tunel
  const fin = p && p.exitCode === null && p.signalCode === null && p.pid && new Promise((r) => p.once('exit', r))
  cerrar()
  await fin
  await conectando?.catch(() => {})
}

/** La llave es opcional; se rechaza el texto pegado de una llave o la pública. */
async function revisarLlave(texto) {
  const llave = String(texto || '').trim().replace(/^"(.*)"$/, '$1').replace(/^~(?=[\\/])/, os.homedir())
  if (!llave) return ''
  const inicio = path.isAbsolute(llave) && !/\.pub$/i.test(llave) && await fs.readFile(llave, 'latin1').catch(() => '')
  if (!inicio || !inicio.includes('PRIVATE KEY')) throw new Error('E_VOICE_KEYFILE')
  return llave
}

async function pedir(ruta, opciones) {
  const s = await servidor()
  if (!s) throw new Error('E_VOICE_CFG')
  await conectar(s)
  const r = await fetch(API + ruta, opciones).catch(() => { throw new Error('E_VOICE') })
  if (!r.ok) throw new Error(`E_VOICE:HTTP ${r.status}`)
  return r
}

const metodos = {
  /** Lo guardado, para rellenar el formulario. */
  async configuracion() {
    const s = await servidor().catch(() => null)
    return s && { host: s.host, port: s.puerto, key: s.llave }
  },
  async guardar(datos) {
    const s = revisarServidor({ ...datos, host: String(datos.host || '').trim(), key: await revisarLlave(datos.key) })
    await desconectar()
    await fs.writeFile(archivo, JSON.stringify({ host: s.host, port: s.puerto, key: s.llave }))
  },
  async olvidar() { await desconectar(); await fs.rm(archivo, { force: true }) },
  /** Las clonadas primero. Sin servidor configurado no hay voces, y no es un error. */
  async voces() {
    if (!(await servidor())) return []
    const { voices = [] } = await (await pedir('/v1/audio/voices', { signal: AbortSignal.timeout(15000) })).json()
    return voices.map((v) => ({ id: String(v.id ?? v), nombre: String(v.name || v.id || v), clon: !!v.clone })).sort((a, b) => b.clon - a.clon)
  },
  async hablar({ voz, texto }) {
    const r = await pedir('/v1/audio/speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(180000),
      body: JSON.stringify({ model: 'tts-1', voice: String(voz), input: String(texto).slice(0, 4000), response_format: 'mp3' }),
    })
    return new Uint8Array(await r.arrayBuffer())
  },
}

module.exports = { argumentos, cerrar, guardarEn(ruta) { archivo = ruta }, metodos, revisarLlave, revisarServidor }
