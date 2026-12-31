import React, { useState, useSyncExternalStore } from 'react'
import { Users } from 'lucide-react'
import { alCambiar, compartidos, compartir, conectar, desconectar, sePuedeCompartir, verEstado } from '../p2p.js'

/** Panel del catálogo «Blackreaven»: conexión y lo que comparto. */
export default function Red({ t, mensaje, libros }) {
  const { activa, gente, error } = useSyncExternalStore(alCambiar, verEstado)
  const [mios, setMios] = useState(compartidos)
  const propios = libros.filter(sePuedeCompartir)
  return <div className="tarjeta">
    <h2><Users size={18} />{t('netTitle')}</h2>
    {activa ? <p className={`estado ${gente ? 'bien' : ''}`} role="status">{gente ? t('netOnline').replace('{n}', gente) : t('netWaiting')}</p>
      : <><p>{t('netIntro')}</p><p className="estado">{t('netWarning')}</p></>}
    {error && <p className="fallo">{mensaje(error)}</p>}
    <button className={`boton ${activa ? 'suave' : ''}`} onClick={activa ? desconectar : conectar}>{t(activa ? 'netLeave' : 'netJoin')}</button>
    <details>
      <summary>{t('netMine')} ({propios.filter((l) => mios.includes(l.id)).length})</summary>
      <p>{t('netMineHint')}</p>
      {propios.map((l) => <label key={l.id} className="opcion"><span>{l.titulo} · {l.extension.toUpperCase()}</span><input type="checkbox" checked={mios.includes(l.id)} onChange={(e) => { compartir(l.id, e.target.checked); setMios(compartidos()) }} /></label>)}
    </details>
  </div>
}
