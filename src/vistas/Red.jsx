import React, { useEffect, useState, useSyncExternalStore } from 'react'
import { Folder, Users } from 'lucide-react'
import { alCambiar, compartidos, compartir, compartirVarios, conectar, deCarpeta, desconectar, sePuedeCompartir, verEstado } from '../p2p.js'

/** Panel del catálogo «Blackreaven»: conexión y lo que comparto. */
export default function Red({ t, mensaje, libros, ir }) {
  const { activa, gente, error } = useSyncExternalStore(alCambiar, verEstado)
  const [mios, setMios] = useState(compartidos)
  const [carpeta, setCarpeta] = useState([])
  useEffect(() => { deCarpeta().then(setCarpeta).catch(() => setCarpeta([])) }, [libros])
  const propios = libros.filter(sePuedeCompartir)
  return <div className="tarjeta">
    <h2><Users size={18} />{t('netTitle')}</h2>
    {activa ? <p className={`estado ${gente ? 'bien' : ''}`} role="status">{gente ? t('netOnline').replace('{n}', gente) : t('netWaiting')}</p>
      : <><p>{t('netIntro')}</p><p className="estado">{t('netWarning')}</p></>}
    {error && <p className="fallo">{mensaje(error)}</p>}
    <button className={`boton ${activa ? 'suave' : ''}`} onClick={activa ? desconectar : conectar}>{t(activa ? 'netLeave' : 'netJoin')}</button>
    <details>
      <summary>{t('netMine')} ({propios.filter((l) => mios.includes(l.id)).length + carpeta.length})</summary>
      <p>{t('netMineHint')}</p>
      <p>{t('netFolder').replace('{n}', carpeta.length)}</p>
      <div className="acciones">
        <button className="boton suave" onClick={() => ir('ajustes')}><Folder size={16} />{t('netFolderSet')}</button>
        {propios.some((l) => !mios.includes(l.id)) && <button className="boton suave" onClick={() => { compartirVarios(propios.map((l) => l.id)); setMios(compartidos()) }}>{t('netAll')}</button>}
      </div>
      {propios.map((l) => <label key={l.id} className="opcion"><span>{l.titulo} · {l.extension.toUpperCase()}</span><input type="checkbox" checked={mios.includes(l.id)} onChange={(e) => { compartir(l.id, e.target.checked); setMios(compartidos()) }} /></label>)}
    </details>
  </div>
}
