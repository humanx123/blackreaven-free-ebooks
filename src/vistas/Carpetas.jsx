import React, { useEffect, useState } from 'react'
import { Folder } from 'lucide-react'
import { olvidarMios } from '../p2p.js'
import { Carpetas as Plugin } from '../repo/red.js'

/** Carpeta de las copias (en Windows, también de los TXT) y carpeta que se comparte en la red Blackreaven. */
export default function Carpetas({ t, mensaje, setAviso }) {
  const [rutas, setRutas] = useState(null)
  const hacer = async (accion, cual) => {
    try { setRutas(await Plugin[accion]({ cual })); olvidarMios() } catch (e) { setAviso(mensaje(e)) }
  }
  useEffect(() => { hacer('estado') }, [])
  return <div className="tarjeta">
    <h2><Folder size={18} />{t('folders')}</h2>
    {[['descargas', 'folderDownloads', 'folderDownloadsHint', 'folderReset'], ['compartida', 'folderShared', 'folderSharedHint', 'folderStop']].map(([cual, titulo, nota, quitar]) => <div key={cual} className="billetera">
      <strong>{t(titulo)}</strong><small>{t(nota)}</small>
      <code>{rutas?.[cual] || t('folderNone')}</code>
      <div className="acciones">
        <button className="boton" onClick={() => hacer('elegir', cual)}>{t('folderChoose')}</button>
        {rutas?.[cual] && <button className="boton suave" onClick={() => hacer('restaurar', cual)}>{t(quitar)}</button>}
      </div>
    </div>)}
  </div>
}
