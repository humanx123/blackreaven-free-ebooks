// Lectura en voz alta con las voces del sistema (motor 'win': speechSynthesis en Windows, VozPlugin.java en Android)
// o con Kokoro en este equipo (windows/kokoro.cjs, KokoroPlugin.java).
import { fonemas } from './fonetica.js'
import { escritorio, plugin } from './repo/red.js'

export const Kokoro = plugin('Kokoro')
export const Voz = plugin('Voz') // solo Android
export const vocesKokoro = async () => { const r = await Kokoro.voces(); return r.voces || r }

/** Voces instaladas en el sistema → [{ id, nombre, idioma }]. En Windows pueden llegar después (evento voiceschanged). */
export const vocesSistema = async () => (escritorio ? speechSynthesis.getVoices().map((v) => ({ id: v.voiceURI, nombre: v.name, idioma: v.lang })) : (await Voz.voces()).voces)
const audio = new Audio()
const listas = new Map() // frase → promesa de audio, para pedir las siguientes por adelantado

export function velocidad(v) { audio.defaultPlaybackRate = v; audio.playbackRate = v }

/** → bytes WAV, o null si no hay nada que pronunciar. */
async function pedir(voz, texto) {
  const f = voz.startsWith('e') ? fonemas(texto) : undefined // Kokoro no trae fonética española
  if (f !== undefined && !/\p{L}/u.test(f)) return null
  const r = await Kokoro.hablar({ voz, texto, fonemas: f })
  return r.datos ? Uint8Array.from(atob(r.datos), (c) => c.charCodeAt(0)) : r
}

function generar(voz, texto) {
  const clave = `${voz.id}\n${texto}`
  if (!listas.has(clave)) {
    const p = pedir(voz.id, texto)
    p.catch(() => listas.delete(clave))
    listas.set(clave, p)
    if (listas.size > 12) listas.delete(listas.keys().next().value)
  }
  return listas.get(clave)
}

function conWindows(texto, { voz, vel, alSonar }) {
  const u = new SpeechSynthesisUtterance(texto)
  u.voice = speechSynthesis.getVoices().find((v) => v.voiceURI === voz.id) || null
  if (u.voice) u.lang = u.voice.lang
  u.rate = vel
  const fin = new Promise((ok, mal) => { u.onend = ok; u.onerror = () => mal(new Error('E_SPEECH')) })
  u.onstart = alSonar
  speechSynthesis.speak(u)
  return { fin, parar: () => speechSynthesis.cancel(), u } // sin guardar `u`, Chromium puede perder el evento onend
}

const conAndroid = (texto, { voz, vel }) => ({ fin: Voz.hablar({ voz: voz.id, texto, vel }), parar: () => { Voz.parar() } })

function conAudio(texto, { voz, siguientes, alSonar }) {
  let vivo = true
  const fin = (async () => {
    const pedido = generar(voz, texto)
    for (const s of siguientes) generar(voz, s).catch(() => {})
    const bytes = await pedido
    if (!vivo || !bytes) return
    const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
    try {
      const acabo = new Promise((ok, mal) => { audio.onended = ok; audio.onerror = () => mal(new Error('E_KOKORO')) })
      audio.src = url
      await audio.play()
      alSonar()
      await acabo
    } finally { URL.revokeObjectURL(url) }
  })()
  return { fin, parar: () => { vivo = false; audio.pause(); audio.onended?.() } }
}

/** → { fin: promesa, parar() }. `voz` = { motor: 'win' | 'kokoro', id }. */
export const decir = (texto, opciones) => (opciones.voz.motor !== 'win' ? conAudio : escritorio ? conWindows : conAndroid)(texto, opciones)
