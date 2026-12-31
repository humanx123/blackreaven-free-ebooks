import React from 'react'
import { BookOpen, Clock, Download, ExternalLink, RotateCcw, Search, Share2, SlidersHorizontal, X } from 'lucide-react'
import { puedeCompartir } from '../almacen.js'
import { editorialesDe, filtrarEditorial } from '../editorial.js'
import { EXTENSIONES } from '../repo/libros.js'
import { nativo } from '../repo/red.js'
import { tamanoTexto } from '../util.js'
import Red from './Red.jsx'
import SinLector from './SinLector.jsx'

const IDIOMAS = [['', 'Cualquiera', 'Any', '不限'], ['es', 'Español', 'Spanish', '西班牙语'], ['en', 'Inglés', 'English', '英语'], ['pt', 'Portugués', 'Portuguese', '葡萄牙语'], ['fr', 'Francés', 'French', '法语'], ['de', 'Alemán', 'German', '德语'], ['it', 'Italiano', 'Italian', '意大利语'], ['ru', 'Ruso', 'Russian', '俄语'], ['zh', 'Chino', 'Chinese', '中文'], ['ca', 'Catalán', 'Catalan', '加泰罗尼亚语']]
const NOMBRE_FUENTE = { blackreaven: 'sourceBlackreaven', gutenberg: 'sourceGutenberg', openlibrary: 'sourceOpenLibrary', libgen: 'sourceLibgen', zlib: 'sourceZlib' }

/** Identificador estable de un formato concreto de una obra (un libro puede tener EPUB, PDF…). */
function idOpcion(libro, o) {
  let h = 0
  for (const c of o.url) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return `${libro.id}-${o.extension}-${h.toString(36)}`
}

function Portada({ src }) {
  const [rota, setRota] = React.useState(false)
  return <div className="portada">{src && !rota ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setRota(true)} /> : <BookOpen />}</div>
}

/** Botón de guardado con sus estados: guardar → progreso → abrir. */
function Descarga({ libro, etiqueta, p }) {
  const { t, guardados, descargas, descargar, cancelar, abrir, leer, compartir } = p
  const d = descargas[libro.id]
  const ficha = guardados.get(libro.id)
  if (ficha) return <span className="guardado-par">
    <button className="boton guardado" onClick={leer(ficha) || (() => abrir(ficha))}>{leer(ficha) ? <BookOpen size={16} /> : <ExternalLink size={16} />}{t(leer(ficha) ? 'read' : 'open')} {etiqueta}</button>
    {puedeCompartir() && <button className="icono" aria-label={`${t('share')} ${etiqueta || ''}`.trim()} title={t('share')} onClick={() => compartir(ficha)}><Share2 size={17} /></button>}
  </span>
  if (d?.estado === 'bajando') {
    const pct = d.total > 0 ? Math.round((d.recibido / d.total) * 100) : 0
    return <div className="progreso">
      <div className="barra" role="progressbar" aria-label={t('downloading')} aria-valuenow={d.total > 0 ? pct : undefined}><i className={d.total > 0 ? '' : 'libre'} style={d.total > 0 ? { width: `${pct}%` } : undefined} /></div>
      <small>{etiqueta} {d.recibido ? `${tamanoTexto(d.recibido)}${d.total > 0 ? ` / ${tamanoTexto(d.total)} · ${pct}%` : ''}` : t('preparing')}</small>
      <button className="icono" aria-label={t('cancel')} onClick={() => cancelar(libro.id)}><X size={17} /></button>
    </div>
  }
  return <button className="boton" onClick={() => descargar(libro)}>{d?.error ? <RotateCcw size={16} /> : <Download size={16} />}{d?.error ? t('retry') : etiqueta ? '' : t('save')} {etiqueta}</button>
}

function Resultado({ libro, p }) {
  const { t, mensaje, formatos, verFormatos, abrirEnlace, descargas, guardados, sinLector, sinPortadas } = p
  const f = formatos[libro.id]
  const opciones = (libro.opciones || f?.lista || []).map((o) => ({ ...libro, ...o, id: idOpcion(libro, o), tamano: o.tamano, etiqueta: `${o.etiqueta || o.extension.toUpperCase()}${o.tamano ? ` · ${tamanoTexto(o.tamano)}` : ''}` }))
  const ids = opciones.length ? opciones.map((o) => o.id) : [libro.id]
  const fallo = ids.map((id) => descargas[id]?.error).find(Boolean)
  const pendiente = libro.fuente === 'openlibrary' && !f?.lista
  return <article>
    <Portada src={sinPortadas ? '' : libro.portada} />
    <div className="datos">
      <h2>{libro.titulo}</h2>
      <p>{[libro.autor || t('authorNA'), libro.anio, libro.editorial].filter(Boolean).join(' · ')}</p>
      <div className="etiquetas">{[libro.extension?.toUpperCase(), !libro.opciones && libro.tamano, libro.idioma].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</div>
    </div>
    <div className="acciones">
      {pendiente && <button className="boton" disabled={f?.cargando} onClick={() => verFormatos(libro)}><Download size={16} />{f?.cargando ? t('webArchiveLoading') : t('webFindFiles')}</button>}
      {opciones.map((o) => (nativo()
        ? <Descarga key={o.id} libro={o} etiqueta={o.etiqueta} p={p} />
        : <a key={o.id} className="boton" href={o.url} target="_blank" rel="noreferrer"><Download size={16} />{o.etiqueta}</a>))}
      {!pendiente && !opciones.length && (libro.fuente === 'openlibrary' ? <small>{t('webArchiveNone')}</small> : <Descarga libro={libro} p={p} />)}
      {libro.pagina && <button className="icono" aria-label={t('viewPage')} title={t('viewPage')} onClick={() => abrirEnlace(libro.pagina)}><ExternalLink size={17} /></button>}
    </div>
    {(fallo || f?.error) && <p className="fallo" role="alert">{mensaje(fallo || f.error)}</p>}
    {ids.some((id) => id === sinLector && guardados.has(id)) && <SinLector {...p} />}
  </article>
}

export default function Buscar(p) {
  const { t, lang, fuentes, fuente, elegirFuente, q, setQ, filtros, setFiltros, busqueda, buscar, recientes, olvidar, mensaje, sinPortadas, ir } = p
  const { estado, libros: todos, hayMas, pagina, error } = busqueda
  const [editorial, setEditorial] = React.useState('')
  const red = fuente === 'blackreaven'
  const libros = filtrarEditorial(todos, editorial)
  const abierta = fuente === 'gutenberg' || fuente === 'openlibrary'
  const filtro = (k) => (e) => setFiltros({ ...filtros, [k]: e.target.value })
  const activos = [filtros.modo !== 'todo', filtros.idioma, !abierta && filtros.extension, fuente !== 'gutenberg' && filtros.anio, editorial].filter(Boolean).length
  return <section>
    {estado === 'inicio' && <div className="intro"><h1>{t('headline')}</h1><p>{t('intro')}</p></div>}
    <div className="fuentes" role="group" aria-label={t('sources')}>
      {fuentes.map((id) => <button key={id} className={fuente === id ? 'activa' : ''} aria-pressed={fuente === id} onClick={() => elegirFuente(id)}>{t(NOMBRE_FUENTE[id])}</button>)}
    </div>
    {red && <Red t={t} mensaje={mensaje} libros={p.libros} ir={p.ir} />}
    <form className="buscador" onSubmit={(e) => { e.preventDefault(); buscar() }}>
      <Search size={19} />
      <input type="search" enterKeyHint="search" autoCapitalize="none" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('placeholder')} aria-label={t('placeholder')} />
      <button className="boton" disabled={q.trim().length < 2 || estado === 'buscando'}>{t('search')}</button>
    </form>
    <details className="filtros">
      <summary><SlidersHorizontal size={15} />{t('searchFilters')}{activos > 0 && <em>{activos}</em>}</summary>
      <div>
        <label>{t('searchIn')}<select value={filtros.modo} onChange={filtro('modo')}><option value="todo">{t('all')}</option><option value="titulo">{t('title')}</option><option value="autor">{t('author')}</option></select></label>
        <label>{t('language')}<select value={filtros.idioma} onChange={filtro('idioma')}>{IDIOMAS.map(([id, es, en, zh]) => <option key={id} value={id}>{{ es, en, zh }[lang]}</option>)}</select></label>
        {!abierta && <label>{t('format')}<select value={filtros.extension} onChange={filtro('extension')}>{EXTENSIONES.map((x) => <option key={x} value={x}>{x ? x.toUpperCase() : t('any')}</option>)}</select></label>}
        {fuente !== 'gutenberg' && <label>{t('year')}<input inputMode="numeric" maxLength={4} value={filtros.anio} onChange={(e) => setFiltros({ ...filtros, anio: e.target.value.replace(/\D/g, '') })} placeholder="2020" /></label>}
        {fuente !== 'gutenberg' && <label>{t('publisher')}<input list="editoriales" autoCapitalize="none" value={editorial} onChange={(e) => setEditorial(e.target.value)} placeholder={t('publisherHint')} />
          <datalist id="editoriales">{editorialesDe(todos).map((e) => <option key={e} value={e} />)}</datalist></label>}
      </div>
    </details>
    {editorial && todos.length > 0 && <p className="nota">{t('publisherShown').replace('{n}', libros.length).replace('{total}', todos.length).replace('{ed}', editorial)} <button className="enlace" onClick={() => setEditorial('')}>{t('clear')}</button></p>}

    {estado === 'inicio' && <>
      {abierta && <p className="nota">{t('openNote')}</p>}
      {recientes.length > 0 && <div className="recientes"><h3><Clock size={14} />{t('recentSearches')}<button onClick={olvidar}>{t('clear')}</button></h3>
        {recientes.map((x) => <button key={x} onClick={() => { setQ(x); buscar({ texto: x }) }}>{x}</button>)}</div>}
      {!nativo() && <p className="nota">{t('webStoreNote')} <button className="enlace" onClick={() => ir('biblioteca')}>{t('importFile')}</button></p>}
    </>}
    {estado === 'buscando' && <div className="lista" aria-busy="true" aria-label={t('searching')}>{[1, 2, 3].map((i) => <div key={i} className="hueco" />)}</div>}
    {estado === 'error' && <div className="vacio" role="alert"><p>{mensaje(error)}</p><button className="boton" onClick={() => buscar()}><RotateCcw size={16} />{t('retry')}</button></div>}
    {estado === 'lista' && !todos.length && <div className="vacio"><BookOpen /><p>{t('noResults')}</p></div>}
    {libros.length > 0 && sinPortadas && <p className="nota">{t('coversHidden')}</p>}
    <div className="lista">{libros.map((l) => <Resultado key={l.id} libro={l} p={p} />)}</div>
    {libros.length > 0 && hayMas && estado !== 'error' && <button className="boton suave ancho" disabled={estado === 'mas'} onClick={() => buscar({ texto: busqueda.texto, pagina: pagina + 1 })}>{estado === 'mas' ? t('searching') : t('more')}</button>}
  </section>
}
