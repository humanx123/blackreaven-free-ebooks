import React, { useEffect, useRef, useState } from 'react'
import { Download, Volume2 } from 'lucide-react'
import { Libros } from '../almacen.js'
import { Kokoro, Voz, decir } from '../voz.js'

const MUESTRA = { e: 'Hola, así sonarán tus libros con esta voz.', a: 'Hello, this is how your books will sound with this voice.' } // Kokoro: cada voz habla un idioma

/** Elige una voz y la oye antes de abrir un libro. */
function Prueba({ t, voces, motor, setAviso, mensaje, children }) {
  const [id, setId] = useState(voces[0]?.id)
  const [ocupado, setOcupado] = useState(false)
  const sonido = useRef(null)
  useEffect(() => () => sonido.current?.parar(), [])
  const probar = async () => {
    setOcupado(true)
    sonido.current = decir(motor === 'kokoro' ? MUESTRA[id[0]] : t('voiceSample'), { voz: { motor, id }, siguientes: [], alSonar() {} })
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

function VocesKokoro({ t, mensaje, setAviso }) {
  const [estado, setEstado] = useState(null)
  const [voces, setVoces] = useState([])
  const [parte, setParte] = useState(0)
  const mirar = async () => { setVoces(await Kokoro.voces()); setEstado(await Kokoro.estado()) }
  useEffect(() => {
    Kokoro.estado().then((e) => (e.bajando ? instalar(e) : mirar())).catch(() => {})
    const oyente = Libros.addListener('progreso', ({ id, recibido, total }) => {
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
      <Prueba {...{ t, voces, setAviso, mensaje }} motor="kokoro"><button className="boton suave" onClick={() => hacer(Kokoro.quitar)}>{t('kokoroRemove')}</button></Prueba>
    </> : <button className="boton" onClick={() => instalar(estado)}><Download size={16} />{t('kokoroInstall')}</button>}
  </div>
}

function VocesVM({ t, mensaje, setAviso }) {
  const [datos, setDatos] = useState({ host: '', port: 22, key: '' })
  const [guardado, setGuardado] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [voces, setVoces] = useState(null)
  const conectar = async () => {
    setOcupado(true)
    try { setVoces(await Voz.voces()) } catch (e) { setVoces(null); setAviso(mensaje(e)) } finally { setOcupado(false) }
  }
  useEffect(() => { Voz.configuracion().then((c) => { if (c) { setDatos(c); setGuardado(true) } }, () => {}) }, [])
  const enviar = async (e) => {
    e.preventDefault()
    setVoces(null); setOcupado(true)
    try { await Voz.guardar(datos); setGuardado(true) } catch (err) { setAviso(mensaje(err)); setOcupado(false); return }
    await conectar()
  }
  const olvidar = async () => { await Voz.olvidar(); setDatos({ host: '', port: 22, key: '' }); setGuardado(false); setVoces(null) }
  const campo = (id, texto, extra) => <label className="campo"><span>{t(texto)}</span><input value={datos[id]} onChange={(e) => setDatos({ ...datos, [id]: e.target.value })} spellCheck={false} autoComplete="off" {...extra} /></label>
  return <div className="tarjeta">
    <h2>{t('vmTitle')}</h2>
    <p>{t('vmIntro')}</p>
    {guardado && !ocupado && <p className={`estado ${voces ? 'bien' : ''}`} role="status">{voces ? `${t('vmReady')} ${voces.length}` : t('vmSaved')}</p>}
    <form onSubmit={enviar}>
      {campo('host', 'vmHost', { required: true, placeholder: 'usuario@192.168.1.50' })}
      {campo('port', 'vmPort', { required: true, type: 'number', min: 1, max: 65535 })}
      {campo('key', 'vmKey', { placeholder: '~\\.ssh\\id_ed25519' })}
      <small>{t('vmHint')}</small>
      <div className="acciones">
        <button className="boton" disabled={ocupado}>{t(ocupado ? 'voicesConnecting' : 'connect')}</button>
        {guardado && <button type="button" className="boton suave" disabled={ocupado} onClick={olvidar}>{t('vmForget')}</button>}
      </div>
    </form>
    {voces?.length > 0 && <Prueba {...{ t, voces, setAviso, mensaje }} motor="servidor" />}
  </div>
}

export default function Voces(p) {
  return <><VocesKokoro {...p} /><VocesVM {...p} /></>
}
