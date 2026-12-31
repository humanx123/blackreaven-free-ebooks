import React, { memo, useCallback, useEffect, useRef, useState } from 'react'
import { AArrowDown, AArrowUp, ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Pause, Play } from 'lucide-react'
import { Libros } from '../almacen.js'
import { abrirLectura } from '../lectura.js'
import { guardarPref, leerPref } from '../repo/prefs.js'
import { Kokoro, Voz, decir, velocidad } from '../voz.js'

const TEMAS = [['oscuro', 'themeDark'], ['negro', 'themeBlack'], ['sepia', 'themeSepia'], ['claro', 'themeLight']]
const VELOCIDADES = [0.7, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2]
const clave = (v) => (v ? `${v.motor}:${v.id}` : '')

const Bloque = memo(function Bloque({ b, activa }) {
  if (b.tipo === 'img') return <img src={b.src} alt={b.alt} />
  const Etiqueta = b.tipo === 'h' ? 'h2' : 'p'
  return <Etiqueta>{b.frases.map((f, i) => <React.Fragment key={i}><span data-frase={b.desde + i} className={b.desde + i === activa ? 'activa' : undefined}>{f}</span> </React.Fragment>)}</Etiqueta>
})

/** Voces de Windows, ya cargadas o cuando lleguen; las del idioma del libro van primero. */
function useVocesWindows(idioma) {
  const [voces, setVoces] = useState(() => speechSynthesis.getVoices())
  useEffect(() => {
    const mirar = () => setVoces(speechSynthesis.getVoices())
    speechSynthesis.addEventListener('voiceschanged', mirar)
    return () => speechSynthesis.removeEventListener('voiceschanged', mirar)
  }, [])
  const suya = (v) => v.lang.slice(0, 2).toLowerCase() === idioma.slice(0, 2).toLowerCase()
  return voces.map((v) => ({ motor: 'win', id: v.voiceURI, nombre: v.name, suya: suya(v) })).sort((a, b) => b.suya - a.suya)
}

export default function Lector({ ficha, t, mensaje, abrir, cerrar }) {
  const [libro, setLibro] = useState(null)
  const [vista, setVista] = useState(null) // { cap, hoja, frase }
  const [error, setError] = useState(null)
  const [sonando, setSonando] = useState(false)
  const [generando, setGenerando] = useState(false)
  const [clones, setClones] = useState({ estado: 'conectando', lista: [] })
  const [pref, setPref] = useState(() => ({ tema: 'oscuro', letra: 19, vel: 1, voz: null, ...leerPref('lector', {}) }))
  const [kokoro, setKokoro] = useState([])
  const cuerpo = useRef(null)
  const turno = useRef(0)
  const salto = useRef(null) // cómo desplazar la página tras cambiar de frase
  const desplazado = useRef(0)
  const windows = useVocesWindows(libro?.idioma || document.documentElement.lang)
  const voz = pref.voz || windows[0]
  const cambiar = (p) => setPref((x) => { const n = { ...x, ...p }; guardarPref('lector', n); return n })

  const ir = async (cap, donde = 0, l = libro) => {
    const mio = ++turno.current
    try {
      const hoja = vista?.cap === cap ? vista.hoja : await l.cargar(cap)
      if (mio !== turno.current) return
      const frase = typeof donde === 'string' ? hoja.marcas[donde] ?? 0 : donde
      salto.current = 'start'
      setVista({ cap, hoja, frase: Math.max(0, Math.min(frase, hoja.frases.length - 1)) })
    } catch { if (mio === turno.current) { setSonando(false); setError({ message: 'E_READ' }) } }
  }
  const mover = (n) => {
    const frase = vista.frase + n
    if (frase >= 0 && frase < vista.hoja.frases.length) { salto.current = 'nearest'; setVista({ ...vista, frase }) } else if (vista.cap + n >= 0 && vista.cap + n < libro.capitulos) ir(vista.cap + n, n < 0 ? Infinity : 0)
    else setSonando(false)
  }
  const actual = useRef({})
  actual.current = { mover, sonando, vista }

  const buscarClones = useCallback(() => {
    setClones((c) => ({ ...c, estado: 'conectando' }))
    Voz.voces().then((lista) => setClones({ estado: 'listo', lista: lista.map((v) => ({ ...v, motor: 'servidor' })) }), (e) => setClones({ estado: 'error', lista: [], error: e }))
  }, [])

  useEffect(() => {
    let abierto, vivo = true
    buscarClones()
    Kokoro.voces().then((l) => setKokoro(l.map((v) => ({ ...v, motor: 'kokoro' }))), () => {})
    ;(async () => {
      try {
        abierto = await abrirLectura(await Libros.leer({ archivo: ficha.archivo }), ficha.extension)
        if (!vivo) { abierto.cerrar(); return }
        if (!abierto.capitulos) throw new Error('E_READ')
        const { cap = 0, frase = 0 } = leerPref(`lector.${ficha.id}`, {})
        setLibro(abierto)
        await ir(Math.min(cap, abierto.capitulos - 1), frase, abierto)
      } catch (e) { if (vivo) setError({ message: e?.message === 'E_MISSING' ? 'E_MISSING' : 'E_READ' }) }
    })()
    return () => { vivo = false; turno.current++; abierto?.cerrar() }
  }, [])

  useEffect(() => {
    if (!vista) return
    guardarPref(`lector.${ficha.id}`, { cap: vista.cap, frase: vista.frase })
    if (!salto.current) return
    const el = cuerpo.current.querySelector(`[data-frase="${vista.frase}"]`)
    desplazado.current = Date.now()
    if (salto.current === 'start') { if (vista.frase && el) el.scrollIntoView({ block: 'start' }); else cuerpo.current.scrollTop = 0 } else {
      const r = el?.getBoundingClientRect(), c = cuerpo.current.getBoundingClientRect()
      if (r && (r.top < c.top + 60 || r.bottom > c.bottom - 90)) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    salto.current = null
  }, [vista])

  // Lectura en voz alta: suena la frase actual y al acabar pasa a la siguiente.
  useEffect(() => { velocidad(pref.vel) }, [pref.vel])
  const velWindows = voz?.motor === 'win' && pref.vel // speechSynthesis no cambia de velocidad a media frase
  useEffect(() => {
    if (!sonando || !vista || !voz) return undefined
    const { frases } = vista.hoja
    const texto = frases[vista.frase] || ''
    let vivo = true
    const seguir = () => { if (vivo) actual.current.mover(1) }
    if (!/[\p{L}\p{N}]/u.test(texto)) { const id = setTimeout(seguir, 250); return () => { vivo = false; clearTimeout(id) } }
    setGenerando(voz.motor !== 'win')
    const d = decir(texto, { voz, vel: pref.vel, siguientes: frases.slice(vista.frase + 1, vista.frase + 3), alSonar: () => { if (vivo) setGenerando(false) } })
    d.fin.then(seguir, (e) => { if (vivo) { setSonando(false); setError(e) } })
    return () => { vivo = false; setGenerando(false); d.parar() }
  }, [sonando, vista, clave(voz), velWindows])

  const alternar = () => { setError(null); setSonando((s) => !s) }
  useEffect(() => {
    const tecla = (e) => {
      if (e.key === 'Escape') { cerrar(); return }
      if (!actual.current.vista || /^(SELECT|INPUT|BUTTON)$/.test(e.target.tagName)) return
      if (e.key === ' ') { e.preventDefault(); alternar() }
      if (e.key === 'ArrowRight') actual.current.mover(1)
      if (e.key === 'ArrowLeft') actual.current.mover(-1)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])

  // Al leer sin voz, la primera frase a la vista es el punto que se guarda y desde donde empieza la voz.
  const reloj = useRef(0)
  const alDesplazar = () => {
    clearTimeout(reloj.current)
    if (sonando || Date.now() - desplazado.current < 500) return
    reloj.current = setTimeout(() => {
      const { vista: v, sonando: s } = actual.current
      if (s || !v || !cuerpo.current) return
      const arriba = cuerpo.current.getBoundingClientRect().top
      const el = [...cuerpo.current.querySelectorAll('[data-frase]')].find((x) => x.getBoundingClientRect().top >= arriba)
      if (el && +el.dataset.frase !== v.frase) setVista({ ...v, frase: +el.dataset.frase })
    }, 250)
  }
  const tocar = (e) => {
    const f = e.target.dataset?.frase
    if (f && !String(getSelection())) setVista({ ...vista, frase: +f })
  }

  const indice = libro?.indice || []
  let punto = -1
  if (vista) indice.forEach((e, k) => { if (e.cap < vista.cap || (e.cap === vista.cap && (vista.hoja.marcas[k] ?? 0) <= vista.frase)) punto = k })
  const grupos = [
    ['voicesCloned', clones.lista.filter((v) => v.clon)], ['voicesServer', clones.lista.filter((v) => !v.clon)], ['voicesKokoro', kokoro], ['voicesWindows', windows],
  ]
  const todas = grupos.flatMap(([, v]) => v)

  return <div className={`lector tema-${pref.tema}`}>
    <header>
      <button className="icono" onClick={cerrar} aria-label={t('back')} title={t('back')}><ArrowLeft size={18} /></button>
      <strong>{ficha.titulo}</strong>
      {libro && vista && (indice.length > 0
        ? <select value={punto} onChange={(e) => { if (+e.target.value >= 0) ir(indice[e.target.value].cap, e.target.value) }} aria-label={t('contents')}>
          {punto < 0 && <option value={-1}>{t('contents')}</option>}
          {indice.map((e, k) => <option key={k} value={k}>{'\u00a0\u00a0'.repeat(e.nivel) + e.titulo}</option>)}
        </select>
        : libro.capitulos > 1 && <select value={vista.cap} onChange={(e) => ir(+e.target.value)} aria-label={t('contents')}>
          {Array.from({ length: libro.capitulos }, (_, i) => <option key={i} value={i}>{t(libro.paginas ? 'page' : 'section')} {i + 1} / {libro.capitulos}</option>)}
        </select>)}
      <select value={pref.tema} onChange={(e) => cambiar({ tema: e.target.value })} aria-label={t('theme')}>{TEMAS.map(([id, texto]) => <option key={id} value={id}>{t(texto)}</option>)}</select>
      <button className="icono" onClick={() => cambiar({ letra: Math.max(14, pref.letra - 2) })} aria-label={t('textSmaller')} title={t('textSmaller')}><AArrowDown size={18} /></button>
      <button className="icono" onClick={() => cambiar({ letra: Math.min(34, pref.letra + 2) })} aria-label={t('textLarger')} title={t('textLarger')}><AArrowUp size={18} /></button>
    </header>

    <div className="hoja" ref={cuerpo} tabIndex={-1} onScroll={alDesplazar} onClick={tocar} style={{ fontSize: pref.letra }}>
      {vista ? <div lang={libro.idioma}>
        {vista.hoja.bloques.map((b, i) => <Bloque key={`${vista.cap}-${i}`} b={b} activa={vista.frase >= b.desde && vista.frase < b.desde + b.frases.length ? vista.frase : -1} />)}
        {!vista.hoja.bloques.length && <p className="nota">{t('noText')}</p>}
        <div className="pasar">
          {vista.cap > 0 && <button className="boton suave" onClick={() => ir(vista.cap - 1)}><ChevronLeft size={16} />{t(libro.paginas ? 'page' : 'section')} {vista.cap}</button>}
          {vista.cap + 1 < libro.capitulos && <button className="boton suave" onClick={() => ir(vista.cap + 1)}>{t(libro.paginas ? 'page' : 'section')} {vista.cap + 2}<ChevronRight size={16} /></button>}
        </div>
      </div> : !error && <p className="nota">{t('opening')}</p>}
    </div>

    {(error || generando || clones.estado !== 'listo') && <div className="estado-voz" role="status">
      {error ? <span className="fallo">{mensaje(error)}</span> : generando ? t('voiceMaking') : clones.estado === 'error' ? mensaje(clones.error) : t('voicesConnecting')}
      {!vista && error && <button className="boton suave" onClick={() => { cerrar(); abrir(ficha) }}><ExternalLink size={16} />{t('open')}</button>}
      {vista && !generando && clones.estado === 'error' && <button className="boton suave" onClick={() => { setError(null); buscarClones() }}>{t('voicesRetry')}</button>}
    </div>}

    {vista && <footer>
      <button className="icono" onClick={() => mover(-1)} aria-label={t('prevSentence')} title={t('prevSentence')}><ChevronLeft size={20} /></button>
      <button className="boton" onClick={alternar} disabled={!voz} aria-label={t(sonando ? 'pause' : 'play')}>{sonando ? <Pause size={18} /> : <Play size={18} />}<span>{t(sonando ? 'pause' : 'play')}</span></button>
      <button className="icono" onClick={() => mover(1)} aria-label={t('nextSentence')} title={t('nextSentence')}><ChevronRight size={20} /></button>
      <select value={pref.vel} onChange={(e) => cambiar({ vel: +e.target.value })} aria-label={t('speed')}>{VELOCIDADES.map((v) => <option key={v} value={v}>{v}×</option>)}</select>
      <select className="voz" value={clave(voz)} onChange={(e) => { setError(null); cambiar({ voz: todas.find((v) => clave(v) === e.target.value) }) }} aria-label={t('voice')}>
        {voz && !todas.some((v) => clave(v) === clave(voz)) && <option value={clave(voz)}>{voz.nombre} ({t('offline')})</option>}
        {grupos.map(([texto, voces]) => voces.length > 0 && <optgroup key={texto} label={t(texto)}>{voces.map((v) => <option key={clave(v)} value={clave(v)}>{v.nombre}</option>)}</optgroup>)}
      </select>
    </footer>}
  </div>
}
