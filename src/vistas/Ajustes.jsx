import React, { Suspense, lazy, useEffect, useState } from 'react'
import { Bitcoin, Copy, Download, ExternalLink, Shield } from 'lucide-react'
import { ZLIB_OFICIAL, conectadoZ, cuotaZ, entrarZ, salirZ } from '../repo/libros.js'
import { escritorio, nativo } from '../repo/red.js'
import { versionMayor } from '../util.js'
import { BILLETERAS, ONION_BROWSER_URL, ORBOT_IOS_URL, READIFY_CODE, READIFY_URL, RELEASES_API, USDC_CONTRACT } from '../enlaces.js'

const VERSION = __APP_VERSION__
const Carpetas = lazy(() => import('./Carpetas.jsx'))
const Voces = lazy(() => import('./Voces.jsx'))

function Tor({ t, tor, torPrefs, cambiarTor, abrirOrbot, setAviso }) {
  const estado = tor.listo ? 'orbotReady' : tor.instalado ? 'orbotNotReady' : 'orbotMissing'
  return <div className="tarjeta">
    <h2>{t('torConfig')}</h2>
    <p>{t('torConfigIntro')}</p>
    <p className={`estado ${tor.listo ? 'bien' : ''}`}>{t(nativo() ? estado : 'orbotUnavailable')}</p>
    {nativo() && <>
      {[['abiertos', 'torOpen'], ['libgen', 'torLibgen'], ['zlib', 'torZlib']].map(([id, texto]) => (
        <label key={id} className="opcion"><span>{t(texto)}</span><input type="checkbox" role="switch" checked={torPrefs[id]} onChange={(e) => { cambiarTor({ ...torPrefs, [id]: e.target.checked }); setAviso(t('torRepoSaved')) }} /></label>
      ))}
      {!tor.listo && <button className="boton" onClick={abrirOrbot}><Shield size={16} />{t(tor.instalado ? 'orbotOpen' : 'getOrbot')}</button>}
    </>}
  </div>
}

function TorIos({ t, abrirEnlace }) {
  return <div className="tarjeta">
    <h2>{t('iosTorTitle')}</h2>
    <p>{t('iosTorIntro')}</p>
    <p className="nota">{t('iosTorScope')}</p>
    <div className="acciones"><button className="boton" onClick={() => abrirEnlace(ORBOT_IOS_URL)}><ExternalLink size={16} />{t('iosOrbotLink')}</button><button className="boton suave" onClick={() => abrirEnlace(ONION_BROWSER_URL)}>{t('iosOnionLink')}</button></div>
    <p className="nota">{t('iosTorCors')}</p>
  </div>
}

function CuentaZ({ t, mensaje, setAviso, abrirEnlace }) {
  const [conectado, setConectado] = useState(conectadoZ)
  const [restantes, setRestantes] = useState(null)
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { if (conectado && restantes === null) cuotaZ().then((c) => setRestantes(c.restantes ?? null)).catch(() => {}) }, [conectado])
  const entrar = async (e) => {
    e.preventDefault(); setOcupado(true)
    try { const s = await entrarZ(correo, contrasena); setRestantes(s.restantes ?? null); setConectado(true); setAviso(t('sessionOn')) } catch (err) { setAviso(mensaje(err)) } finally { setContrasena(''); setOcupado(false) }
  }
  return <div className="tarjeta">
    <h2>{t('zAccount')}</h2>
    {!nativo() ? <p>{t('webZlibNote')}</p> : conectado ? <>
      <p className="estado bien">{t('connected')}{restantes !== null && ` · ${restantes} ${t('remaining')}`}</p>
      <button className="boton suave" onClick={() => { salirZ(); setConectado(false); setRestantes(null); setAviso(t('sessionRemoved')) }}>{t('disconnect')}</button>
    </> : <>
      <p>{t('zOptional')}</p>
      <form onSubmit={entrar}>
        <input type="email" required autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder={t('email')} aria-label={t('email')} />
        <input type="password" required autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} placeholder={t('password')} aria-label={t('password')} />
        <small>{t('token')}</small>
        <div className="acciones"><button className="boton" disabled={ocupado}>{t(ocupado ? 'connecting' : 'connect')}</button><button type="button" className="boton suave" onClick={() => abrirEnlace(`${ZLIB_OFICIAL}/register`)}>{t('registerZ')}</button></div>
      </form>
    </>}
  </div>
}

function Actualizar({ t, abrirEnlace }) {
  const [info, setInfo] = useState({})
  const mirar = async () => {
    setInfo({ estado: 'updateChecking' })
    try {
      const r = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } })
      if (!r.ok) throw new Error(String(r.status))
      const v = await r.json()
      const instalador = v.assets.find((a) => (escritorio ? /\.exe$/i : /\.apk$/i).test(a.name))
      const nueva = versionMayor(v.tag_name, VERSION) && instalador
      setInfo({ estado: nueva ? 'updateAvailable' : 'updateCurrent', version: v.tag_name, url: nueva && instalador.browser_download_url })
    } catch { setInfo({ estado: 'updateError' }) }
  }
  return <div className="tarjeta">
    <h2>{t('updateTitle')} · v{VERSION}</h2>
    {!nativo() ? <p>{t('webUpdateInfo')}</p> : <>
      {info.estado && <p role="status">{t(info.estado)}{info.url && ` · ${info.version}`}</p>}
      {info.url ? <><button className="boton" onClick={() => abrirEnlace(info.url)}><Download size={16} />{t('updateDownload')}</button><small>{t('updateInstall')}</small></>
        : <button className="boton suave" disabled={info.estado === 'updateChecking'} onClick={mirar}>{t('updateCheck')}</button>}
    </>}
  </div>
}

function Donar({ t, copiar, setAviso, OpenFile }) {
  const abrir = async (uri) => {
    try { if (nativo()) await OpenFile.abrirBilletera({ uri }); else location.href = uri } catch { setAviso(t('walletError')) }
  }
  return <div className="tarjeta">
    <h2><Bitcoin size={20} />{t('donationTitle')}</h2>
    <p>{t('donationIntro')}</p>
    {BILLETERAS.map((b) => <div key={b.id} className="billetera">
      <strong>{t(`${b.id}Title`)}</strong><small>{t(`${b.id}Network`)}</small>
      <code>{b.direccion}</code>
      <div className="acciones"><button className="boton" onClick={() => copiar(b.direccion)}><Copy size={15} />{t('copy')}</button><button className="boton suave" onClick={() => abrir(b.uri)}>{t('openWallet')}</button></div>
      {b.id === 'usdc' && <small>{t('usdcContract')}: <code>{USDC_CONTRACT}</code></small>}
    </div>)}
  </div>
}

export default function Ajustes(p) {
  const { t, iosWeb, copiar, abrirEnlace } = p
  return <section className="ajustes">
    <div className="titulo"><h1>{t('settings')}</h1></div>
    {iosWeb ? <TorIos {...p} /> : <Tor {...p} />}
    <CuentaZ {...p} />
    {nativo() && <Suspense><Carpetas {...p} /></Suspense>}
    {escritorio && <Suspense><Voces {...p} /></Suspense>}
    <Actualizar {...p} />
    <div className="tarjeta">
      <h2>{t('readifyTitle')}</h2>
      <p>{t('readifyIntro')}</p>
      <p>{t('inviteCode')}: <code>{READIFY_CODE}</code></p>
      <div className="acciones"><button className="boton" onClick={() => abrirEnlace(READIFY_URL)}><ExternalLink size={16} />{t('readifyLink')}</button><button className="boton suave" onClick={() => copiar(READIFY_CODE)}><Copy size={15} />{t('copy')}</button></div>
      <small>{t('rewardTitle')}</small>
      <ul><li>{t('reward1')}</li><li>{t('reward2')}</li></ul>
    </div>
    <Donar {...p} />
  </section>
}
