// Lectura en voz alta: voces de Windows (speechSynthesis), Kokoro en este equipo (windows/kokoro.cjs) o un servidor propio (windows/voz.cjs).
import { plugin } from './repo/red.js'

export const Voz = plugin('Voz')
export const Kokoro = plugin('Kokoro')
const audio = new Audio()
const listas = new Map() // frase → promesa de audio, para pedir las siguientes por adelantado

export function velocidad(v) { audio.defaultPlaybackRate = v; audio.playbackRate = v }

function generar(voz, texto) {
  const clave = `${voz.motor}:${voz.id}\n${texto}`
  if (!listas.has(clave)) {
    const p = (voz.motor === 'kokoro' ? Kokoro : Voz).hablar({ voz: voz.id, texto })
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

function conAudio(texto, { voz, siguientes, alSonar }) {
  let vivo = true
  const fin = (async () => {
    const pedido = generar(voz, texto)
    for (const s of siguientes) generar(voz, s).catch(() => {})
    const bytes = await pedido
    if (!vivo) return
    const url = URL.createObjectURL(new Blob([bytes], { type: voz.motor === 'kokoro' ? 'audio/wav' : 'audio/mpeg' }))
    try {
      const acabo = new Promise((ok, mal) => { audio.onended = ok; audio.onerror = () => mal(new Error('E_VOICE')) })
      audio.src = url
      await audio.play()
      alSonar()
      await acabo
    } finally { URL.revokeObjectURL(url) }
  })()
  return { fin, parar: () => { vivo = false; audio.pause(); audio.onended?.() } }
}

/** → { fin: promesa, parar() }. `voz` = { motor: 'win' | 'kokoro' | 'servidor', id }. */
export const decir = (texto, opciones) => (opciones.voz.motor === 'win' ? conWindows : conAudio)(texto, opciones)
