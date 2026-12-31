import React, { useEffect, useRef } from 'react'
import { Bookmark, Download, Trash2, X } from 'lucide-react'
import { ordenar } from '../notas.js'

/** Bloc de notas del libro. `abierta` = id de la nota que se acaba de crear o tocar. */
export default function Notas({ t, notas, abierta, cambiar, borrar, ir, descargar, cerrar }) {
  const lista = useRef(null)
  useEffect(() => {
    const el = abierta && lista.current.querySelector(`[data-nota="${abierta.id}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'nearest' })
    if (abierta.escribir) el.querySelector('textarea').focus()
  }, [abierta])
  return <aside className="notas" aria-label={t('notebook')}>
    <div className="notas-titulo">
      <strong>{t('notebook')}</strong>
      <button className="boton suave" onClick={descargar} disabled={!notas.length}><Download size={16} />TXT</button>
      <button className="icono" onClick={cerrar} aria-label={t('closeNotebook')} title={t('closeNotebook')}><X size={18} /></button>
    </div>
    <div className="notas-lista" ref={lista}>
      {!notas.length && <p className="nota">{t('notebookEmpty')}</p>}
      {ordenar(notas).map((n) => <div key={n.id} data-nota={n.id} className={abierta?.id === n.id ? 'abierta' : undefined}>
        <small>{n.tipo === 'marca' && <Bookmark size={13} />}{n.lugar}</small>
        <button className="cita" onClick={() => ir(n)} title={t('goToText')}>{n.texto}</button>
        <textarea rows={2} value={n.nota} onChange={(e) => cambiar(n.id, e.target.value)} placeholder={t('notePlaceholder')} aria-label={t('note')} />
        <button className="icono" onClick={() => borrar(n.id)} aria-label={t('delete')} title={t('delete')}><Trash2 size={16} /></button>
      </div>)}
    </div>
  </aside>
}
