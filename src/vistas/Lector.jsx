import React, { memo, useEffect, useMemo, useRef, useState } from 'react'
import { AArrowDown, AArrowUp, ArrowLeft, Bookmark, ChevronLeft, ChevronRight, ExternalLink, Highlighter, NotebookPen, Pause, Play, StickyNote } from 'lucide-react'
import { Libros, leerLibro } from '../almacen.js'
import { abrirLectura } from '../lectura.js'
import { enTexto, seleccion, tramos } from '../notas.js'
import { guardarPref, leerPref } from '../repo/prefs.js'
import { escritorio } from '../repo/red.js'
import { Kokoro, Voz, decir, velocidad, vocesKokoro, vocesSistema } from '../voz.js'
import Notas from './Notas.jsx'

const TEMAS = [['oscuro', 'themeDark'], ['negro', 'themeBlack'], ['sepia', 'themeSepia'], ['claro', 'themeLight']]
const VELOCIDADES = [0.7, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2]
const clave = (v) => (v ? `${v.motor}:${v.id}` : '')

const Bloque = memo(function Bloque({ b, activa, notas }) {
  if (b.tipo === 'img') return <img src={b.src} alt={b.alt} />
  const Etiqueta = b.tipo === 'h' ? 'h2' : 'p'
  return <Etiqueta>{b.frases.map((f, i) => <React.Fragment key={i}><span data-frase={b.desde + i} className={b.desde + i === activa ? 'activa' : undefined}>{tramos(f, b.desde + i, notas).map(([texto, id], k) => (id ? <mark key={k} data-id={id}>{texto}</mark> : texto))}</span> </React.Fragment>)}</Etiqueta>
})

/** Voces del sistema, ya cargadas o cuando lleguen; las del idioma del libro van primero. */
function useVocesSistema(idioma) {
  const [voces, setVoces] = useState([])
  useEffect(() => {
    const mirar = () => vocesSistema().then(setVoces, () => {})
    mirar()
    if (!escritorio) return undefined
    speechSynthesis.addEventListener('voiceschanged', mirar)
    return () => speechSynthesis.removeEventListener('voiceschanged', mirar)
  }, [])
  const suya = (v) => v.idioma.slice(0, 2).toLowerCase() === idioma.slice(0, 2).toLowerCase()
  return voces.map((v) => ({ motor: 'win', id: v.id, nombre: v.nombre, suya: suya(v) })).sort((a, b) => b.suya - a.suya)
}

export default function Lector({ ficha, t, mensaje, abrir, cerrar }) {
  const [libro, setLibro] = useState(null)
  const [vista, setVista] = useState(null) // { cap, hoja, frase }
  const [error, setError] = useState(null)
  const [sonando, setSonando] = useState(false)
  const [generando, setGenerando] = useState(false)
  const [pref, setPref] = useState(() => ({ tema: 'oscuro', letra: 19, vel: 1, voz: null, ...leerPref('lector', {}) }))
  const [kokoro, setKokoro] = useState([])
  const [notas, setNotas] = useState(() => leerPref(`lector.notas.${ficha.id}`, []))
  const [bloc, setBloc] = useState(null) // null = cerrado; { id, escribir } = nota señalada
  const [elegido, setElegido] = useState(null) // texto seleccionado y dónde poner sus botones
  const [aviso, setAviso] = useState('')
  const cuerpo = useRef(null)
  const turno = useRef(0)
  const salto = useRef(null) // cómo desplazar la página tras cambiar de frase
  const desplazado = useRef(0)
  const sistema = useVocesSistema(libro?.idioma || document.documentElement.lang)
  const voz = pref.voz?.motor === 'servidor' ? sistema[0] : pref.voz || sistema[0] // 'servidor': voces por SSH que hubo hasta la 1.4.0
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
  actual.current = { mover, sonando, vista, bloc }

  useEffect(() => {
    let abierto, vivo = true
    vocesKokoro().then((l) => setKokoro(l.map((v) => ({ ...v, motor: 'kokoro' }))), () => {})
    ;(async () => {
      try {
        abierto = await abrirLectura(await leerLibro(ficha), ficha.extension)
        if (!vivo) { abierto.cerrar(); return }
        if (!abierto.capitulos) throw new Error('E_READ')
        const { cap = 0, frase = 0 } = leerPref(`lector.${ficha.id}`, {})
        setLibro(abierto)
        await ir(Math.min(cap, abierto.capitulos - 1), frase, abierto)
      } catch (e) { if (vivo) setError({ message: e?.message === 'E_MISSING' ? 'E_MISSING' : 'E_READ' }) }
    })()
    return () => {
      vivo = false; turno.current++; abierto?.cerrar()
      if (!escritorio) { Kokoro.soltar().catch(() => {}); Voz.pantalla({ encendida: false }) }
    }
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
  useEffect(() => { if (!escritorio) Voz.pantalla({ encendida: sonando }) }, [sonando])
  const velSistema = voz?.motor === 'win' && pref.vel // las voces del sistema no cambian de velocidad a media frase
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
  }, [sonando, vista, clave(voz), velSistema])

  const alternar = () => { setError(null); setSonando((s) => !s) }
  useEffect(() => {
    const tecla = (e) => {
      if (e.key === 'Escape') { if (actual.current.bloc) setBloc(null); else cerrar(); return }
      if (!actual.current.vista || /^(SELECT|INPUT|BUTTON|TEXTAREA)$/.test(e.target.tagName)) return
      if (e.key === ' ') { e.preventDefault(); alternar() }
      if (e.key === 'ArrowRight') actual.current.mover(1)
      if (e.key === 'ArrowLeft') actual.current.mover(-1)
    }
    addEventListener('keydown', tecla)
    const atras = window.blackreavenBack // botón Atrás de Android
    window.blackreavenBack = () => { if (actual.current.bloc) setBloc(null); else cerrar(); return true }
    return () => { removeEventListener('keydown', tecla); window.blackreavenBack = atras }
  }, [])

  // Al leer sin voz, si la frase actual sale de la vista, la primera visible pasa a ser el punto que se guarda y desde donde empieza la voz.
  const reloj = useRef(0)
  const alDesplazar = () => {
    clearTimeout(reloj.current)
    if (sonando || Date.now() - desplazado.current < 500) return
    reloj.current = setTimeout(() => {
      const { vista: v, sonando: s } = actual.current
      if (s || !v || !cuerpo.current) return
      const { top: arriba, bottom: abajo } = cuerpo.current.getBoundingClientRect()
      const ya = cuerpo.current.querySelector(`[data-frase="${v.frase}"]`)?.getBoundingClientRect()
      if (ya && ya.top >= arriba && ya.top < abajo) return // sigue a la vista: p. ej. al abrir el bloc o cambiar la letra
      const el = [...cuerpo.current.querySelectorAll('[data-frase]')].find((x) => x.getBoundingClientRect().top >= arriba)
      if (el && +el.dataset.frase !== v.frase) setVista({ ...v, frase: +el.dataset.frase })
    }, 250)
  }
  const tocar = (e) => {
    if (String(getSelection())) return
    const f = e.target.closest('[data-frase]')?.dataset.frase
    if (f) setVista({ ...vista, frase: +f })
    const { id } = e.target.dataset
    if (id) setBloc({ id })
  }

  // Subrayados, notas y marcadores.
  useEffect(() => {
    const mirar = () => {
      const s = seleccion(cuerpo.current)
      const r = s && getSelection().getRangeAt(0).getBoundingClientRect()
      setElegido(s && { ...s, x: Math.max(110, Math.min(innerWidth - 110, r.left + r.width / 2)), y: r.top > 120 ? r.top - 50 : Math.min(r.bottom + 8, innerHeight - 120) })
    }
    // Con el dedo no hay pointerup: Android se queda el gesto. Se espera a que la selección deje de moverse.
    let espera
    const alCambiar = () => { clearTimeout(espera); if (getSelection().isCollapsed) setElegido(null); else if (!escritorio) espera = setTimeout(mirar, 300) }
    const alSoltar = () => setTimeout(mirar) // al soltar, el navegador aún no ha quitado la selección anterior
    document.addEventListener('selectionchange', alCambiar)
    document.addEventListener('pointerup', alSoltar)
    return () => { clearTimeout(espera); document.removeEventListener('selectionchange', alCambiar); document.removeEventListener('pointerup', alSoltar) }
  }, [])
  const guardarNotas = (lista) => { setNotas(lista); if (!guardarPref(`lector.notas.${ficha.id}`, lista)) setError({ message: 'E_SPACE' }) }
  const anotar = (datos, escribir) => {
    const n = { id: crypto.randomUUID(), cap: vista.cap, lugar: indice[lugarDe(datos.desde[0])]?.titulo.trim() || `${t(libro.paginas ? 'page' : 'section')} ${vista.cap + 1}`, nota: '', ...datos }
    guardarNotas([...notas, n])
    setBloc((b) => (b || escribir ? { id: n.id, escribir } : b))
  }
  const subrayar = (escribir) => {
    const { desde, hasta, texto } = elegido
    anotar({ tipo: 'sub', desde, hasta, texto }, escribir)
    getSelection().removeAllRanges()
  }
  const marcador = vista && notas.find((n) => n.tipo === 'marca' && n.cap === vista.cap && n.desde[0] === vista.frase)
  const marcar = () => {
    if (marcador) { borrarNota(marcador.id); return }
    const frase = Math.max(0, vista.frase)
    anotar({ tipo: 'marca', desde: [frase, 0], hasta: [frase, 0], texto: vista.hoja.frases[frase] || '…' })
  }
  const borrarNota = (id) => guardarNotas(notas.filter((n) => n.id !== id))
  const descargarNotas = async () => {
    try { const { nombre } = await Libros.guardarTexto({ nombre: `${ficha.titulo} - ${t('notebook')}`, texto: enTexto(ficha, notas, t) }); setAviso(`${t('savedDownloads')}: ${nombre}`) } catch (e) { setError(e) }
  }
  useEffect(() => { const id = aviso && setTimeout(() => setAviso(''), 6000); return () => clearTimeout(id) }, [aviso])
  // Escribir en una nota no cambia los subrayados: así no se vuelve a pintar el capítulo con cada tecla.
  const subrayados = useMemo(() => notas.filter((n) => n.cap === vista?.cap), [notas.map((n) => n.id).join(), vista?.cap])

  const indice = libro?.indice || []
  const lugarDe = (frase) => indice.findLastIndex((e, k) => e.cap < vista.cap || (e.cap === vista.cap && (vista.hoja.marcas[k] ?? 0) <= frase))
  const punto = vista ? lugarDe(vista.frase) : -1
  const grupos = [
    ['voicesKokoro', kokoro], ['voicesSystem', sistema],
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
      {vista && <button className={`icono ${marcador ? 'puesto' : ''}`} onClick={marcar} aria-pressed={!!marcador} aria-label={t('bookmark')} title={t('bookmark')}><Bookmark size={18} /></button>}
      {vista && <button className={`icono ${bloc ? 'puesto' : ''}`} onClick={() => setBloc(bloc ? null : {})} aria-pressed={!!bloc} aria-label={t('notebook')} title={t('notebook')}><NotebookPen size={18} /></button>}
    </header>

    <div className="centro">
    <div className="hoja" ref={cuerpo} tabIndex={-1} onScroll={() => { if (elegido && escritorio) setElegido(null); alDesplazar() }} onClick={tocar} style={{ fontSize: pref.letra }}>
      {vista ? <div lang={libro.idioma}>
        {vista.hoja.bloques.map((b, i) => <Bloque key={`${vista.cap}-${i}`} b={b} activa={vista.frase >= b.desde && vista.frase < b.desde + b.frases.length ? vista.frase : -1} notas={subrayados} />)}
        {!vista.hoja.bloques.length && <p className="nota">{t('noText')}</p>}
        <div className="pasar">
          {vista.cap > 0 && <button className="boton suave" onClick={() => ir(vista.cap - 1)}><ChevronLeft size={16} />{t(libro.paginas ? 'page' : 'section')} {vista.cap}</button>}
          {vista.cap + 1 < libro.capitulos && <button className="boton suave" onClick={() => ir(vista.cap + 1)}>{t(libro.paginas ? 'page' : 'section')} {vista.cap + 2}<ChevronRight size={16} /></button>}
        </div>
      </div> : !error && <p className="nota">{t('opening')}</p>}
    </div>
    {bloc && vista && <Notas {...{ t, notas }} abierta={bloc} cambiar={(id, nota) => guardarNotas(notas.map((n) => (n.id === id ? { ...n, nota } : n)))} borrar={borrarNota} ir={(n) => { setBloc({ id: n.id }); ir(n.cap, n.desde[0]) }} descargar={descargarNotas} cerrar={() => setBloc(null)} />}
    </div>

    {elegido && <div className={`elegido ${escritorio ? '' : 'abajo'}`} role="toolbar" style={escritorio ? { left: elegido.x, top: elegido.y } : undefined} onPointerDown={(e) => e.preventDefault()} onPointerUp={(e) => e.stopPropagation()}>
      <button onClick={() => subrayar(false)}><Highlighter size={16} />{t('highlight')}</button>
      <button onClick={() => subrayar(true)}><StickyNote size={16} />{t('note')}</button>
    </div>}

    {(error || aviso || generando) && <div className="estado-voz" role="status">
      {error ? <span className="fallo">{mensaje(error)}</span> : aviso || t('voiceMaking')}
      {!vista && error && <button className="boton suave" onClick={() => { cerrar(); abrir(ficha) }}><ExternalLink size={16} />{t('open')}</button>}
    </div>}

    {vista && <footer>
      <button className="icono" onClick={() => mover(-1)} aria-label={t('prevSentence')} title={t('prevSentence')}><ChevronLeft size={20} /></button>
      <button className="boton" onClick={alternar} disabled={!voz} aria-label={t(sonando ? 'pause' : 'play')}>{sonando ? <Pause size={18} /> : <Play size={18} />}<span>{t(sonando ? 'pause' : 'play')}</span></button>
      <button className="icono" onClick={() => mover(1)} aria-label={t('nextSentence')} title={t('nextSentence')}><ChevronRight size={20} /></button>
      <select value={pref.vel} onChange={(e) => cambiar({ vel: +e.target.value })} aria-label={t('speed')}>{VELOCIDADES.map((v) => <option key={v} value={v}>{v}×</option>)}</select>
      <select className="voz" value={clave(voz)} onChange={(e) => { setError(null); cambiar({ voz: todas.find((v) => clave(v) === e.target.value) }) }} aria-label={t('voice')}>
        {!todas.length && <option value="">{t('voicesNone')}</option>}
        {voz && !todas.some((v) => clave(v) === clave(voz)) && <option value={clave(voz)}>{voz.nombre} ({t('offline')})</option>}
        {grupos.map(([texto, voces]) => voces.length > 0 && <optgroup key={texto} label={t(texto)}>{voces.map((v) => <option key={clave(v)} value={clave(v)}>{v.nombre}</option>)}</optgroup>)}
      </select>
    </footer>}
  </div>
}
