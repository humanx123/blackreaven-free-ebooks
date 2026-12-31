import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Library, Search, Settings, Shield } from 'lucide-react'
import { buscarGutenberg, buscarLibgen, buscarOpenLibrary, buscarZlib, enlaceLibro, formatosArchive } from './repo/libros.js'
import { UA, escritorio, estadoTor, guardarTor, nativo, plugin, preferenciasTor, torPara, TorHttp } from './repo/red.js'
import { guardarPref, leerPref } from './repo/prefs.js'
import { Libros, abrirLibro, borrarLibro, compartirLibro, compartirLibros, exportarLibro, guardarLibro, importarArchivo, listarLibros, migrarANativo, registrarDescarga } from './almacen.js'
import { nombreArchivo } from './util.js'
import { STR, STR_WINDOWS } from './textos.js'
import Buscar from './vistas/Buscar.jsx'
import Biblioteca from './vistas/Biblioteca.jsx'
import Ajustes from './vistas/Ajustes.jsx'
import { bajarDeRed, buscarBlackreaven, cancelarDeRed, reconectar } from './p2p.js'
import { seLee } from './lectura.js'
import './style.css'

const Lector = lazy(() => import('./vistas/Lector.jsx'))
const OpenFile = plugin('OpenFile')
const IOS_WEB = !nativo() && (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
const TABS = ['buscar', 'biblioteca', 'ajustes']
const FUENTES = [...(nativo() ? ['blackreaven'] : []), 'gutenberg', 'openlibrary', ...(nativo() ? ['libgen', 'zlib'] : [])]
const BUSCADORES = { blackreaven: buscarBlackreaven, gutenberg: buscarGutenberg, openlibrary: buscarOpenLibrary, libgen: buscarLibgen, zlib: buscarZlib }
const parametro = (k) => new URLSearchParams(location.search).get(k)

function idiomaInicial() {
  const navegador = (navigator.language || 'en').slice(0, 2)
  return [localStorage.getItem('blackreaven-language-v2'), parametro('lang'), navegador].find((x) => STR[x]) || 'en'
}

function App() {
  const [lang, setLang] = useState(idiomaInicial)
  const t = useCallback((k) => (escritorio && STR_WINDOWS[lang][k]) ?? STR[lang][k] ?? STR.en[k] ?? k, [lang])
  const [tab, setTab] = useState(() => (TABS.includes(parametro('view')) ? parametro('view') : 'buscar'))
  const [aviso, setAviso] = useState('')

  const [fuente, setFuente] = useState(() => { const f = leerPref('fuente', ''); return FUENTES.includes(f) ? f : nativo() ? 'libgen' : 'gutenberg' })
  const [q, setQ] = useState('')
  const [filtros, setFiltros] = useState({ modo: 'todo', extension: '', idioma: '', anio: '' })
  const [busqueda, setBusqueda] = useState({ estado: 'inicio', libros: [], pagina: 1, hayMas: false })
  const [recientes, setRecientes] = useState(() => leerPref('recientes', []))
  const [formatos, setFormatos] = useState({})
  const turno = useRef(0)

  const [libros, setLibros] = useState([])
  const [descargas, setDescargas] = useState({})
  const [sinLector, setSinLector] = useState('')
  const [leyendo, setLeyendo] = useState(null)

  const [torPrefs, setTorPrefs] = useState(preferenciasTor)
  const [tor, setTor] = useState({ instalado: false, listo: false })
  const torPedido = nativo() && Object.values(torPrefs).some(Boolean)

  const mensaje = useCallback((e) => {
    const [codigo, resto] = String(e?.codigo || e?.message || e).split(':')
    const detalle = e?.detalle || resto
    const texto = t(codigo) === codigo ? t('E_UNKNOWN') : t(codigo)
    return detalle ? `${texto} (${detalle})` : texto
  }, [t])
  const recargar = useCallback(async () => setLibros(await listarLibros()), [])

  useEffect(() => {
    localStorage.setItem('blackreaven-language-v2', lang)
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang
  }, [lang])

  useEffect(() => {
    migrarANativo().catch(() => {}).then(recargar).catch(() => setAviso(t('E_LIBRARY')))
    if (!nativo()) {
      navigator.storage?.persist?.().catch(() => {})
      if ('serviceWorker' in navigator && location.pathname.includes('/app/')) navigator.serviceWorker.register('./sw.js').catch(() => {})
      return undefined
    }
    const oyente = Libros.addListener('progreso', ({ id, recibido, total }) => setDescargas((d) => (d[id]?.estado === 'bajando' ? { ...d, [id]: { ...d[id], recibido, total } } : d)))
    return () => { oyente.then((o) => o.remove()) }
  }, [])

  // El estado de Orbot solo se consulta cuando importa y con la app a la vista.
  useEffect(() => {
    if (!nativo()) return undefined
    const mirar = () => { if (!document.hidden) estadoTor().then(setTor) }
    mirar()
    if (!torPedido && tab !== 'ajustes') return undefined
    const reloj = setInterval(mirar, 4000)
    document.addEventListener('visibilitychange', mirar)
    return () => { clearInterval(reloj); document.removeEventListener('visibilitychange', mirar) }
  }, [torPedido, tab])

  useEffect(() => { if (nativo()) reconectar() }, [])

  useEffect(() => {
    if (!aviso) return undefined
    const id = setTimeout(() => setAviso(''), 4500)
    return () => clearTimeout(id)
  }, [aviso])

  // Botón Atrás de Android (MainActivity.java): vuelve a Buscar; si ya está ahí, deja la app.
  useEffect(() => {
    window.blackreavenBack = () => { if (tab === 'buscar') return false; ir('buscar'); return true }
  }, [tab])

  const ir = (destino) => { setTab(destino); window.scrollTo(0, 0) }
  const abrirEnlace = async (url) => {
    try { if (nativo()) await OpenFile.abrirEnlace({ url }); else window.open(url, '_blank', 'noopener,noreferrer') } catch { setAviso(t('E_OPEN')) }
  }
  const copiar = async (texto) => {
    try { await navigator.clipboard.writeText(texto); setAviso(t('copied')) } catch { setAviso(t('E_COPY')) }
  }

  // ------------------------------------------------------------ Tor
  const cambiarTor = (p) => { guardarTor(p); setTorPrefs(p) }
  const abrirOrbot = async () => {
    if (!tor.instalado) { await TorHttp.instalar().catch(() => {}); setAviso(t('installOrbot')); return false }
    if (!tor.listo) { await TorHttp.iniciar({ abrir: true }).catch(() => {}); setAviso(t('starting')) }
    return true
  }
  const alternarTor = async () => {
    if (!nativo()) { if (IOS_WEB) ir('ajustes'); else setAviso(t('torAndroid')); return }
    if (torPedido) { cambiarTor({ abiertos: false, libgen: false, zlib: false }); setAviso(t('direct')); return }
    if (!(await abrirOrbot())) return
    cambiarTor({ abiertos: true, libgen: true, zlib: true })
    if (tor.listo) setAviso(t('torActivated'))
  }

  // ------------------------------------------------------------ búsqueda
  const buscar = async ({ texto = q, pagina = 1, en = fuente } = {}) => {
    texto = texto.trim()
    if (texto.length < 2) return
    const mio = ++turno.current
    document.activeElement?.blur?.()
    setBusqueda((b) => ({ ...b, estado: pagina > 1 ? 'mas' : 'buscando', libros: pagina > 1 ? b.libros : [], error: '' }))
    if (pagina === 1) {
      const lista = [texto, ...recientes.filter((x) => x.toLowerCase() !== texto.toLowerCase())].slice(0, 8)
      setRecientes(lista); guardarPref('recientes', lista)
    }
    try {
      const r = await BUSCADORES[en](texto, { ...filtros, pagina })
      if (mio !== turno.current) return // llegó una búsqueda más nueva
      setBusqueda((b) => {
        const previos = pagina > 1 ? b.libros : []
        const vistos = new Set(previos.map((x) => x.id))
        return { estado: 'lista', libros: [...previos, ...r.libros.filter((x) => !vistos.has(x.id) && vistos.add(x.id))], pagina, hayMas: r.hayMas, texto }
      })
    } catch (e) {
      if (mio === turno.current) setBusqueda((b) => ({ ...b, estado: 'error', error: e, texto }))
    }
  }
  const elegirFuente = (f) => {
    turno.current++
    setFuente(f); guardarPref('fuente', f)
    setBusqueda({ estado: 'inicio', libros: [], pagina: 1, hayMas: false })
    if (q.trim().length > 1) buscar({ en: f })
  }
  const verFormatos = async (libro) => {
    setFormatos((f) => ({ ...f, [libro.id]: { cargando: true } }))
    try { const lista = await formatosArchive(libro.iaIds); setFormatos((f) => ({ ...f, [libro.id]: { lista } })) } catch (e) { setFormatos((f) => ({ ...f, [libro.id]: { error: e } })) }
  }

  // ------------------------------------------------------------ descargas y biblioteca
  const descargar = async (libro) => {
    const { id } = libro
    const poner = (d) => setDescargas((x) => ({ ...x, [id]: d }))
    poner({ estado: 'bajando', recibido: 0, total: 0 })
    try {
      if (libro.fuente === 'blackreaven') {
        const bytes = await bajarDeRed(libro, (recibido, total) => poner({ estado: 'bajando', recibido, total }))
        await guardarLibro({ id, titulo: libro.titulo, autor: libro.autor, extension: libro.extension, idioma: libro.idioma, anio: libro.anio, editorial: libro.editorial, origen: 'blackreaven' }, new Blob([bytes]))
      } else {
        const { url, fuente: via } = await enlaceLibro(libro)
        const r = await Libros.bajar({ id, url, ...nombreArchivo(libro), tor: torPara(via), cabeceras: { 'User-Agent': UA, Accept: '*/*' } })
        await registrarDescarga(libro, r)
      }
      await recargar()
      poner(undefined)
      setAviso(t('saved'))
    } catch (e) {
      poner(/E_CANCELLED/.test(e?.message) ? undefined : { estado: 'error', error: e })
    }
  }
  const cancelar = (id) => (id.startsWith('br-') ? cancelarDeRed(id) : Libros.cancelar({ id }).catch(() => {}))
  const conLibro = (accion, bien) => async (ficha) => {
    try { await accion(ficha); setSinLector(''); if (bien) setAviso(t(bien)) } catch (e) {
      if (String(e?.message).includes('NO_COMPATIBLE_READER')) setSinLector(ficha.id)
      else setAviso(mensaje(e))
    }
  }
  const abrir = conLibro(abrirLibro)
  const leer = (ficha) => (nativo() && seLee(ficha) ? () => setLeyendo(ficha) : null)
  const exportar = conLibro(exportarLibro, nativo() ? 'savedDownloads' : '')
  const compartir = conLibro(compartirLibro, escritorio ? 'shareCopied' : '')
  const compartirTodos = conLibro(compartirLibros, escritorio ? 'shareCopied' : '')
  const borrar = conLibro(async (f) => { await borrarLibro(f); await recargar() }, 'deleted')
  const importar = async (archivos) => {
    try { for (const a of archivos) await importarArchivo(a); if (archivos.length) setAviso(t('imported')) } catch (e) { setAviso(t('importError')) } finally { recargar() }
  }

  const guardados = useMemo(() => new Map(libros.map((l) => [l.id, l])), [libros])
  const comun = { t, lang, mensaje, abrirEnlace, copiar, setAviso, ir, sinLector, abrir, leer, compartir }
  const enMarcha = Object.values(descargas).filter((d) => d?.estado === 'bajando').length

  if (leyendo) return <Suspense><Lector key={leyendo.id} ficha={leyendo} t={t} mensaje={mensaje} abrir={abrir} cerrar={() => setLeyendo(null)} /></Suspense>
  return <div className="app">
    <header className="cabecera">
      <img className="marca" src="./blackreaven-raven-logo.png" alt="" />
      <div className="nombre"><strong>Blackreaven</strong><small>for free e-Books</small></div>
      <select className="idioma" value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('interfaceLanguage')}>
        <option value="en">EN</option><option value="es">ES</option><option value="zh">中文</option>
      </select>
      <button className={`tor ${torPedido ? (tor.listo ? 'listo' : 'espera') : ''}`} onClick={alternarTor} aria-pressed={torPedido} aria-label={t('tor')}>
        <Shield size={16} /><span>{IOS_WEB ? t('iosTorButton') : torPedido ? (tor.listo ? t('torOn') : t('torWait')) : t('tor')}</span>
      </button>
    </header>

    <nav>
      {[['buscar', Search, 'search'], ['biblioteca', Library, 'library'], ['ajustes', Settings, 'settings']].map(([id, Icono, texto]) => (
        <button key={id} className={tab === id ? 'activa' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => ir(id)}>
          <Icono size={17} /><span>{t(texto)}</span>{id === 'biblioteca' && libros.length > 0 && <em className={enMarcha ? 'latido' : ''}>{libros.length}</em>}
        </button>
      ))}
    </nav>

    <main>
      {tab === 'buscar' && <Buscar {...comun} {...{ fuentes: FUENTES, fuente, elegirFuente, q, setQ, filtros, setFiltros, busqueda, buscar, recientes, formatos, verFormatos, libros, guardados, descargas, descargar, cancelar, sinPortadas: torPara(fuente) }}
        olvidar={() => { setRecientes([]); guardarPref('recientes', []) }} />}
      {tab === 'biblioteca' && <Biblioteca {...comun} {...{ libros, exportar, compartir, compartirTodos, borrar, importar }} />}
      {tab === 'ajustes' && <Ajustes {...comun} {...{ tor, torPrefs, cambiarTor, abrirOrbot, iosWeb: IOS_WEB, OpenFile }} />}
    </main>

    <footer><BookOpen size={14} />{t('localFiles')} · {t(nativo() ? 'optionalAI' : 'noAI')}<span>Made by xHumanx &amp; AI · Hecho xHumanx &amp; IA</span></footer>
    {aviso && <div className="aviso" role="status">{aviso}</div>}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
