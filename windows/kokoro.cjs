// Voces Kokoro en este equipo, sin conexión. El motor (sherpa-onnx) va en la app; el modelo se descarga una vez desde Ajustes.
const { createHash } = require('node:crypto')
const { createReadStream } = require('node:fs')
const fs = require('node:fs/promises')
const path = require('node:path')
const { fonemas } = require('./fonetica.cjs')

const ORIGEN = 'https://huggingface.co/csukuangfj/kokoro-multi-lang-v1_0/resolve/8da34122463e59320677a45b8b86ff182ba07c82'
const ARCHIVOS = [ // nombre, bytes, sha256
  ['model.onnx', 325560556, 'b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11'],
  ['voices.bin', 28200960, '1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29'],
  ['lexicon-us-en.txt', 5956885, '7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14'],
  ['tokens.txt', 687, '6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425'],
]
const TOTAL = ARCHIVOS.reduce((n, [, bytes]) => n + bytes, 0)
const VOCES = [['ef_dora', 'Dora (español)', 28], ['em_alex', 'Alex (español)', 29], ['em_santa', 'Santa (español)', 53], ['af_heart', 'Heart (English)', 3], ['am_michael', 'Michael (English)', 16]]

/** Audio de 16 bits mono con su cabecera WAV. */
function wav(muestras, frecuencia) {
  const b = Buffer.alloc(44 + muestras.length * 2)
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(frecuencia, 24); b.writeUInt32LE(frecuencia * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(muestras.length * 2, 40)
  muestras.forEach((m, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, m)) * 32767), 44 + i * 2))
  return b
}

async function huella(ruta) {
  const h = createHash('sha256')
  for await (const trozo of createReadStream(ruta)) h.update(trozo)
  return h.digest('hex')
}

/** `carpeta()` = dónde vive el modelo; `descargar` es el de main.cjs, con el mismo aviso de progreso. */
module.exports = ({ carpeta, descargar }) => {
  let motor, bajando, ocupado = false
  const cola = []
  const ruta = (nombre) => path.join(carpeta(), nombre)
  const esta = ([nombre, bytes]) => fs.stat(ruta(nombre)).then((s) => s.size === bytes, () => false)
  const instalado = async () => (await Promise.all(ARCHIVOS.map(esta))).every(Boolean)

  function cargar() {
    const { OfflineTts } = require('sherpa-onnx-node')
    motor ||= OfflineTts.createAsync({ model: { kokoro: { model: ruta('model.onnx'), voices: ruta('voices.bin'), tokens: ruta('tokens.txt'), lexicon: ruta('lexicon-us-en.txt') }, numThreads: 2, provider: 'cpu' }, maxNumSentences: 1 })
    motor.catch(() => { motor = null })
    return motor
  }

  async function sintetizar({ voz, texto }) {
    const elegida = VOCES.find(([id]) => id === voz)
    if (!elegida || !(await instalado())) throw new Error('E_KOKORO_MISSING')
    const opciones = { sid: elegida[2], speed: 1 }
    if (voz.startsWith('e')) {
      const f = fonemas(texto)
      if (!/\p{L}/u.test(f)) return wav([], 24000)
      opciones.phonemeCodepoints = [[...f].map((c) => c.codePointAt(0))]
    }
    const { samples, sampleRate } = await (await cargar()).generateAsync({ text: texto, enableExternalBuffer: false, generationConfig: opciones })
    return wav(samples, sampleRate)
  }

  async function atender() {
    if (ocupado) return
    ocupado = true
    for (let p; (p = cola.shift());) await sintetizar(p.datos).then(p.ok, p.mal)
    ocupado = false
  }

  async function instalar(ctl) {
    let previo = 0
    try {
      await fs.mkdir(carpeta(), { recursive: true })
      for (const archivo of ARCHIVOS) {
        const [nombre, bytes, sha] = archivo
        if (!(await esta(archivo))) {
          const parcial = ruta(`${nombre}.part`)
          try {
            await descargar({ id: 'kokoro', url: `${ORIGEN}/${nombre}`, previo, total: TOTAL }, parcial, ctl)
            if (await huella(parcial) !== sha) throw new Error('E_KOKORO_FILE')
            await fs.rename(parcial, ruta(nombre))
          } finally { await fs.rm(parcial, { force: true }) }
        }
        previo += bytes
      }
    } catch (e) {
      if (ctl.signal.aborted && ctl.signal.reason === 'usuario') throw new Error('E_CANCELLED')
      throw /^E_/.test(e.message) || e.code === 'ENOSPC' ? e : new Error('E_NET')
    }
  }

  return {
    estado: async () => ({ instalado: await instalado(), bajando: !!bajando, bytes: TOTAL }),
    voces: async () => ((await instalado()) ? VOCES.map(([id, nombre]) => ({ id, nombre })) : []),
    /** Si ya se está descargando (se salió de Ajustes y se volvió), espera a la misma descarga. */
    instalar: () => (bajando ||= { ctl: new AbortController(), fin: null }).fin ||= instalar(bajando.ctl).finally(() => { bajando = null }),
    cancelar() { bajando?.ctl.abort('usuario') },
    async quitar() { motor = null; await fs.rm(carpeta(), { recursive: true, force: true }) },
    /** De uno en uno. Al saltar de página solo interesan las últimas frases pedidas: las viejas se descartan. */
    hablar: ({ voz, texto }) => new Promise((ok, mal) => {
      cola.push({ datos: { voz: String(voz), texto: String(texto).slice(0, 4000) }, ok, mal })
      while (cola.length > 3) cola.shift().mal(new Error('E_CANCELLED'))
      atender()
    }),
  }
}
module.exports.wav = wav
