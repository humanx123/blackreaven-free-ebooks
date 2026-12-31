import React, { useEffect, useRef, useState } from 'react'
import { BookOpen, Download, ExternalLink, Library, Search, Share2, Trash2, Upload } from 'lucide-react'
import { nativo } from '../repo/red.js'
import { puedeCompartir } from '../almacen.js'
import { ordenarLibros, tamanoTexto } from '../util.js'
import SinLector from './SinLector.jsx'

// En Android el selector atenúa los formatos que no conoce (MOBI, FB2…), así que ahí se muestran todos los archivos.
const TIPOS = nativo() ? undefined : '.pdf,.epub,.mobi,.azw3,.fb2,.djvu,.cbz,.cbr,.txt,.html,.htm'

function Libro({ l, p }) {
  const { t, abrir, leer, exportar, compartir, borrar, sinLector } = p
  const [seguro, setSeguro] = useState(false)
  useEffect(() => {
    if (!seguro) return undefined
    const id = setTimeout(() => setSeguro(false), 4000)
    return () => clearTimeout(id)
  }, [seguro])
  return <article>
    <div className={`lomo f-${l.extension}`}>{l.extension.toUpperCase()}</div>
    <div className="datos">
      <h2>{l.titulo}</h2>
      <p>{l.autor || t('authorNA')}</p>
      <div className="etiquetas"><span>{tamanoTexto(l.tamano)}</span><span>{new Date(l.saved).toLocaleDateString(document.documentElement.lang)}</span></div>
    </div>
    <div className="acciones">
      {leer(l) && <button className="boton" onClick={leer(l)}><BookOpen size={16} />{t('read')}</button>}
      <button className={`boton ${leer(l) ? 'suave' : ''}`} onClick={() => abrir(l)}><ExternalLink size={16} />{t('open')}</button>
      <button className="icono" aria-label={t('saveDownloads')} title={t('saveDownloads')} onClick={() => exportar(l)}><Download size={18} /></button>
      {puedeCompartir() && <button className="icono" aria-label={t('share')} title={t('share')} onClick={() => compartir(l)}><Share2 size={18} /></button>}
      <button className={`icono peligro ${seguro ? 'seguro' : ''}`} aria-label={seguro ? t('deleteConfirm') : t('delete')} title={t('delete')} onClick={() => (seguro ? borrar(l) : setSeguro(true))}><Trash2 size={18} />{seguro && t('deleteConfirm')}</button>
    </div>
    {sinLector === l.id && <SinLector {...p} />}
  </article>
}

export default function Biblioteca(p) {
  const { t, libros, importar, ir, compartirTodos } = p
  const [texto, setTexto] = useState('')
  const [orden, setOrden] = useState('reciente')
  const entrada = useRef(null)
  const lista = ordenarLibros(libros, { texto, orden })
  const total = libros.reduce((n, l) => n + (l.tamano || 0), 0)
  return <section>
    <div className="titulo">
      <div><h1>{t('library')}</h1><small>{libros.length} {t('files')}{total > 0 && ` · ${tamanoTexto(total)}`}</small></div>
      <div className="acciones-titulo">
        {libros.length > 1 && puedeCompartir() && <button className="icono" aria-label={t('shareShown')} title={t('shareShown')} onClick={() => compartirTodos(lista)} disabled={!lista.length}><Share2 size={18} /></button>}
        <button className="boton suave" onClick={() => entrada.current.click()}><Upload size={16} />{t('importFile')}</button>
      </div>
      <input ref={entrada} type="file" multiple accept={TIPOS} hidden onChange={(e) => { importar([...e.target.files]); e.target.value = '' }} />
    </div>
    {libros.length > 3 && <div className="buscador filtro">
      <Search size={18} />
      <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={t('filterLibrary')} aria-label={t('filterLibrary')} />
      <select value={orden} onChange={(e) => setOrden(e.target.value)} aria-label={t('sort')}><option value="reciente">{t('sortRecent')}</option><option value="titulo">{t('title')}</option><option value="autor">{t('author')}</option></select>
    </div>}
    <div className="lista">{lista.map((l) => <Libro key={l.id} l={l} p={p} />)}</div>
    {!lista.length && <div className="vacio"><Library /><p>{libros.length ? t('noMatch') : t('emptyLibrary')}</p>{!libros.length && <button className="boton" onClick={() => ir('buscar')}><Search size={16} />{t('searchBooks')}</button>}</div>}
  </section>
}
