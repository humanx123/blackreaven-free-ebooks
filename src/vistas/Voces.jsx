import React, { useEffect, useRef, useState } from 'react'
import { Download, Volume2 } from 'lucide-react'
import { Libros } from '../almacen.js'
import { escritorio } from '../repo/red.js'
import { Kokoro, decir, vocesKokoro } from '../voz.js'

const MUESTRA = { e: 'Hola, así sonarán tus libros con esta voz.', a: 'Hello, this is how your books will sound with this voice.' } // Kokoro: cada voz habla un idioma

/** Elige una voz y la oye antes de abrir un libro. */
function Prueba({ t, voces, setAviso, mensaje, children }) {
  const [id, setId] = useState(voces[0]?.id)
  const [ocupado, setOcupado] = useState(false)
  const sonido = useRef(null)
  useEffect(() => () => sonido.current?.parar(), [])
  const probar = async () => {
    setOcupado(true)
    sonido.current = decir(MUESTRA[id[0]], { voz: { motor: 'kokoro', id }, siguientes: [], alSonar() {} })
    try { await sonido.current.fin } catch (e) { setAviso(mensaje(e)) } finally { setOcupado(false) }
  }
  return <>
    {voces.length > 0 && <select value={id} onChange={(e) => setId(e.target.value)} aria-label={t('voice')}>{voces.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select>}
    <div className="acciones">
      {voces.length > 0 && <button type="button" className="boton" disabled={ocupado} onClick={probar}><Volume2 size={16} />{t('voiceTest')}</button>}
      {children}
    </div>
  </>
}

export default function Voces({ t, mensaje, setAviso }) {
  const [estado, setEstado] = useState(null)
  const [voces, setVoces] = useState([])
  const [parte, setParte] = useState(0)
  const mirar = async () => { setVoces(await vocesKokoro()); setEstado(await Kokoro.estado()) }
  useEffect(() => {
    Kokoro.estado().then((e) => (e.bajando ? instalar(e) : mirar())).catch(() => {})
    const oyente = (escritorio ? Libros : Kokoro).addListener('progreso', ({ id, recibido, total }) => {
      if (id === 'kokoro') setParte(recibido / total)
    })
    return () => { oyente.then((o) => o.remove()) }
  }, [])
  const hacer = async (accion) => { try { await accion() } catch (e) { if (e.message !== 'E_CANCELLED') setAviso(mensaje(e)) } finally { await mirar() } }
  const instalar = (e) => { setParte(0); setEstado({ ...e, bajando: true }); hacer(Kokoro.instalar) }
  if (!estado) return null
  return <div className="tarjeta">
    <h2>{t('kokoroTitle')}</h2>
    <p>{t('kokoroIntro')}</p>
    {estado.bajando ? <>
      <div className="barra ancha" role="progressbar" aria-label={t('kokoroInstall')} aria-valuenow={Math.round(parte * 100)}><i style={{ width: `${parte * 100}%` }} /></div>
      <small>{Math.floor(parte * 100)} % · {Math.round(parte * estado.bytes / 1e6)} / {Math.round(estado.bytes / 1e6)} MB</small>
      <button className="boton suave" onClick={() => Kokoro.cancelar()}>{t('cancelDownload')}</button>
    </> : estado.instalado ? <>
      <p className="estado bien">{t('kokoroReady')}</p>
      <Prueba {...{ t, voces, setAviso, mensaje }}><button className="boton suave" onClick={() => hacer(Kokoro.quitar)}>{t('kokoroRemove')}</button></Prueba>
    </> : <button className="boton" onClick={() => instalar(estado)}><Download size={16} />{t('kokoroInstall')}</button>}
  </div>
}
