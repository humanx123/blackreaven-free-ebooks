import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Bitcoin, Download, ExternalLink, Heart, Library, Search, Settings, Shield, Trash2, Wifi, WifiOff } from 'lucide-react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { bajarLibro, buscarLibgen, buscarZlib, enlaceLibro, EXTENSIONES, entrarZ, salirZ, cuotaZ, conectadoZ } from './repo/libros.js'
import { estadoTor, fijarTor, nativo, torPedido, TorHttp } from './repo/red.js'
import './style.css'
const OpenFile = registerPlugin('OpenFile')

const DB = 'blackreaven-library-v1', STORE = 'books'
const BTC_ADDRESS = '' // Set only after the maintainer supplies a verified public address.
const READIFY_URL = 'https://app.readifyai.com/invite/READ-QEVBI?lang=es'
const READIFY_CODE = 'READ-QEVBI'
const STR = {
  es: {
    search:'Buscar', library:'Mi biblioteca', donate:'Donar', settings:'Configuraci\u00f3n', open:'Abrir', tor:'Activar Tor', torOn:'Tor conectado', torWait:'Tor · esperando Orbot',
    eyebrow:'LECTURA LIBRE · DESCARGAS LOCALES', headline:'Encuentra tu próximo libro.', intro:'Busca en repositorios gratuitos y guarda tus archivos dentro del dispositivo. Sin cuenta en Blackreaven.',
    sourceLibgen:'Library Genesis', sourceZlib:'Z-Library', connected:'Z-Library conectada', remaining:'descargas restantes hoy', disconnect:'Desconectar',
    cancelLogin:'Cancelar inicio de sesión', connectZ:'Conectar cuenta opcional de Z-Library', email:'Correo', password:'Contraseña (no se guarda)', connect:'Conectar', token:'Solo se almacena el token de sesión en este dispositivo.',
    zOptional:'Opcional. Tus datos se usan solo para iniciar sesi\u00f3n en este dispositivo.', sessionRemoved:'Sesi\u00f3n local eliminada.',
    placeholder:'Título, autor o ISBN', searchFilters:'Filtros de búsqueda', searchIn:'Buscar en', all:'Todo', title:'Título', author:'Autor', format:'Formato', any:'Cualquiera', language:'Idioma', year:'Año',
    save:'Guardar en mi dispositivo', more:'Cargar más resultados', emptySearch:'Busca un libro por título, autor o ISBN.', savedTitle:'Guardados en este dispositivo', files:'archivos', authorNA:'Autor no indicado', export:'Exportar archivo',
    emptyLibrary:'Tus descargas aparecerán aquí y se guardan solo en este dispositivo.', searchBooks:'Buscar libros', localFiles:'Archivos en almacenamiento interno del dispositivo', noAI:'Sin IA · sin traducción',
    torAndroid:'Tor está disponible en la APK Android con Orbot instalado.', direct:'Búsquedas en conexión directa.', installOrbot:'Instala Orbot para usar Tor y vuelve a esta app.', starting:'Orbot se está iniciando. Activa la conexión y vuelve aquí.', torActivated:'Tor activado para búsqueda y descarga.',
    searching:'Buscando…', noResults:'No encontré resultados. Prueba otro término o quita filtros.', searchFailed:'Falló la búsqueda.', downloading:'Descargando', saved:'Guardado en la biblioteca interna', downloadFailed:'No se pudo descargar el archivo.',
    connecting:'Conectando con Z-Library…', sessionOn:'Sesión de Z-Library conectada en este dispositivo.', loginFailed:'No se pudo iniciar sesión.',
    donationTitle:'Apoya Blackreaven', donationIntro:'Si te sirve esta app, puedes apoyar su desarrollo con una donación en Bitcoin.',
    btcPending:'A\u00fan no hay una direcci\u00f3n BTC verificada del mantenedor. No env\u00edes fondos a direcciones de otros proyectos.', btcLabel:'Direcci\u00f3n Bitcoin', copy:'Copiar', copied:'Direcci\u00f3n copiada.', readifyTitle:'Readify AI \u00b7 invitaci\u00f3n', readifyIntro:'Si quieres leer con voz de IA, prueba Readify AI con este enlace y c\u00f3digo de invitaci\u00f3n.', inviteCode:'C\u00f3digo', rewardTitle:'Beneficios indicados por la invitaci\u00f3n', reward1:'Completa el registro: audio HD durante 7 d\u00edas.', reward2:'Tu amigo escucha durante 10 minutos: 1 cupo de clonaci\u00f3n de voz.', readifyLink:'Abrir Readify AI', openError:'No se pudo abrir el archivo en otra aplicaci\u00f3n.',
  },
  en: {
    search:'Search', library:'My library', donate:'Donate', settings:'Settings', open:'Open', tor:'Enable Tor', torOn:'Tor connected', torWait:'Tor · waiting for Orbot',
    eyebrow:'OPEN READING · LOCAL DOWNLOADS', headline:'Find your next book.', intro:'Search free repositories and keep files on your device. No Blackreaven account required.',
    sourceLibgen:'Library Genesis', sourceZlib:'Z-Library', connected:'Z-Library connected', remaining:'downloads left today', disconnect:'Disconnect',
    cancelLogin:'Cancel sign in', connectZ:'Connect optional Z-Library account', email:'Email', password:'Password (not saved)', connect:'Connect', token:'Only the session token is stored on this device.',
    placeholder:'Title, author, or ISBN', searchFilters:'Search filters', searchIn:'Search by', all:'All', title:'Title', author:'Author', format:'Format', any:'Any', language:'Language', year:'Year',
    save:'Save to my device', more:'Load more results', emptySearch:'Search by title, author, or ISBN.', savedTitle:'Saved on this device', files:'files', authorNA:'Author not listed', export:'Export file',
    emptyLibrary:'Your downloads will appear here and stay on this device.', searchBooks:'Search books', localFiles:'Files stored on this device', noAI:'No AI · no translation',
    torAndroid:'Tor is available in the Android APK with Orbot installed.', direct:'Searching directly.', installOrbot:'Install Orbot to use Tor, then return to this app.', starting:'Orbot is starting. Enable the connection and return here.', torActivated:'Tor enabled for search and downloads.',
    searching:'Searching…', noResults:'No results found. Try another term or remove filters.', searchFailed:'Search failed.', downloading:'Downloading', saved:'Saved to your local library', downloadFailed:'Could not download the file.',
    connecting:'Connecting to Z-Library…', sessionOn:'Z-Library session connected on this device.', loginFailed:'Could not sign in.',
    zOptional:'Optional. Your details are used only to sign in on this device.', sessionRemoved:'Local session removed.',
    donationTitle:'Support Blackreaven', donationIntro:'If this app is useful to you, you can support its development with a Bitcoin donation.',
    btcPending:'There is no maintainer-verified BTC address yet. Do not send funds to addresses from other projects.', btcLabel:'Bitcoin address', copy:'Copy', copied:'Address copied.', readifyTitle:'Readify AI \u00b7 invitation', readifyIntro:'For AI-voiced reading, try Readify AI with this invite link and code.', inviteCode:'Invite code', rewardTitle:'Rewards stated in the invitation', reward1:'Complete sign-up: HD audio for 7 days.', reward2:'Your friend listens for 10 minutes: 1 voice-cloning credit.', readifyLink:'Open Readify AI', openError:'Could not open this file in another app.',
  }
}
function dbOpen() { return new Promise((resolve,reject)=>{ const req=indexedDB.open(DB,1); req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'}); req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error) }) }
async function allBooks(){const db=await dbOpen();return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve(r.result.sort((a,b)=>b.saved-a.saved));r.onerror=()=>reject(r.error)})}
async function putBook(book){const db=await dbOpen();return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).put(book);r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
async function removeBook(id){const db=await dbOpen();return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).delete(id);r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
const size=(n)=>n<1048576?`${Math.max(1,Math.round(n/1024))} KB`:`${(n/1048576).toFixed(1)} MB`
const extSafe=(e)=>/^[a-z0-9]{1,8}$/i.test(e||'')?e.toLowerCase():'bin'
const LANGS=[['','Cualquiera','Any'],['es','Español','Spanish'],['en','Inglés','English'],['pt','Portugués','Portuguese'],['fr','Francés','French'],['de','Alemán','German'],['it','Italiano','Italian'],['ru','Ruso','Russian'],['zh','Chino','Chinese'],['ca','Catalán','Catalan']]

function App(){
  const [lang,setLang]=useState(()=>new URLSearchParams(location.search).get('lang')==='en'?'en':localStorage.getItem('blackreaven-language')==='en'?'en':'es'), t=(key)=>STR[lang][key]||key
  const [tab,setTab]=useState(()=>{const v=new URLSearchParams(location.search).get('view');return ['buscar','biblioteca','ajustes'].includes(v)?v:'buscar'}),[lastDownloaded,setLastDownloaded]=useState(null),[fuente,setFuente]=useState('libgen'),[q,setQ]=useState('')
  const [filtros,setFiltros]=useState({modo:'todo',temas:['libros'],extension:'',idioma:'',anio:''})
  const [tor,setTor]=useState({pedido:torPedido(),instalado:false,listo:false}),[items,setItems]=useState([]),[books,setBooks]=useState([]),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[page,setPage]=useState(1),[more,setMore]=useState(false)
  const [zLogin,setZLogin]=useState(false),[zEmail,setZEmail]=useState(''),[zPassword,setZPassword]=useState(''),[zAccount,setZAccount]=useState({connected:conectadoZ(),remaining:null})
  const refresh=async()=>setBooks(await allBooks())
  useEffect(()=>{localStorage.setItem('blackreaven-language',lang);document.documentElement.lang=lang},[lang])
  useEffect(()=>{refresh();const poll=()=>estadoTor().then(s=>setTor(old=>({...old,...s}))).catch(()=>{});poll();const timer=setInterval(poll,2500);return()=>clearInterval(timer)},[])
  useEffect(()=>{const id=setTimeout(()=>setMessage(''),4200);return()=>clearTimeout(id)},[message])
  const toggleTor=async()=>{
    if(!nativo())return setMessage(t('torAndroid'))
    if(tor.pedido){fijarTor(false);setTor(s=>({...s,pedido:false}));setMessage(t('direct'));return}
    if(!tor.instalado){await TorHttp.instalar().catch(()=>{});setMessage(t('installOrbot'));return}
    fijarTor(true);setTor(s=>({...s,pedido:true}));if(!tor.listo){await TorHttp.iniciar({abrir:true}).catch(()=>{});setMessage(t('starting'))}else setMessage(t('torActivated'))
  }
  const search=async(e,p=1)=>{
    e?.preventDefault();if(!q.trim())return;setBusy(t('searching'))
    try{const r=fuente==='libgen'?await buscarLibgen(q,{...filtros,pagina:p}):await buscarZlib(q,{...filtros,pagina:p});setItems(old=>p>1?[...old,...r.libros.filter(b=>!old.some(x=>(x.md5||x.zid)===(b.md5||b.zid)))]:r.libros);setPage(p);setMore(r.hayMas);if(!r.libros.length&&p===1)setMessage(t('noResults'))}
    catch(err){setMessage(err.message||t('searchFailed'))}finally{setBusy('')}
  }
  const download=async(book)=>{
    const id=book.md5||book.zid;setBusy(`${t('downloading')} ${book.titulo}…`)
    try{const{url,via}=await enlaceLibro(book);const bytes=await bajarLibro(url);const name=`${String(book.titulo||'ebook').replace(/[\\/:*?"<>|]/g,'_').slice(0,100)}.${extSafe(book.extension)}`;const item={id,nombre:name,titulo:book.titulo,autor:book.autor||'',extension:extSafe(book.extension),bytes,tamano:bytes.byteLength,via,saved:Date.now(),origen:book.fuente};await putBook(item);await refresh();setMessage(`${t('saved')} · ${via}`)}catch(err){setMessage(err.message||t('downloadFailed'))}finally{setBusy('')}
  }
  const mimeFor=(book)=>({pdf:'application/pdf',epub:'application/epub+zip',mobi:'application/x-mobipocket-ebook',azw3:'application/vnd.amazon.ebook',txt:'text/plain',html:'text/html'}[book.extension]||'application/octet-stream')
  const openBook=async(book)=>{try{if(Capacitor.isNativePlatform()){const bytes=book.bytes instanceof Uint8Array?book.bytes:new Uint8Array(book.bytes);let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));await OpenFile.abrir({name:book.nombre,mime:mimeFor(book),base64:btoa(binary)});return}const url=URL.createObjectURL(new Blob([book.bytes],{type:mimeFor(book)}));const win=window.open(url,'_blank');if(!win){const a=document.createElement('a');a.href=url;a.download=book.nombre;a.click()}setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(err){setMessage(err.message||t('openError'))}}
  const exportBook=(book)=>{const url=URL.createObjectURL(new Blob([book.bytes],{type:mimeFor(book)}));const a=document.createElement('a');a.href=url;a.download=book.nombre;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
  const loginZ=async(e)=>{e.preventDefault();setBusy(t('connecting'));try{const session=await entrarZ(zEmail,zPassword);setZPassword('');setZAccount({connected:true,remaining:session.restantes??null});setZLogin(false);setMessage(t('sessionOn'))}catch(err){setMessage(err.message||t('loginFailed'))}finally{setBusy('')}}
  const copyAddress=async()=>{if(BTC_ADDRESS){await navigator.clipboard.writeText(BTC_ADDRESS);setMessage(t('copied'))}}
  return <main>
    <header><div className="brand"><img className="mark" src="/blackreaven-raven-logo.png" alt="Blackreaven raven, key and books"/><div><strong>Blackreaven</strong><small>for free e-Books</small></div></div><div className="head-actions"><button className="lang" onClick={()=>setLang(lang==='es'?'en':'es')} aria-label={t('language')}>{lang==='es'?'ES':'EN'}</button><button className={`tor ${tor.pedido&&tor.listo?'on':''}`} onClick={toggleTor}><Shield size={17}/>{tor.pedido?tor.listo?t('torOn'):t('torWait'):t('tor')}</button></div></header>
    <div className="intro"><span className="eyebrow">{t('eyebrow')}</span><h1>{t('headline')}</h1><p>{t('intro')}</p></div>
    <nav><button className={tab==='buscar'?'selected':''} onClick={()=>setTab('buscar')}><Search size={16}/>{t('search')}</button><button className={tab==='biblioteca'?'selected':''} onClick={()=>{setTab('biblioteca');refresh()}}><Library size={16}/>{t('library')} <span>{books.length}</span></button><button className={tab==='ajustes'?'selected':''} onClick={()=>setTab('ajustes')}><Settings size={16}/>{t('settings')}</button></nav>
    {tab==='buscar'?<section>
      <div className="sources">{[['libgen',t('sourceLibgen')],['zlib',t('sourceZlib')]].map(([id,label])=><button key={id} className={fuente===id?'active':''} onClick={()=>{setFuente(id);setItems([])}}>{label}</button>)}</div>

      <form className="search" onSubmit={search}><Search size={19}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={t('placeholder')}/><button disabled={!!busy||q.trim().length<2}>{t('search')}</button></form>
      <details className="filters"><summary>{t('searchFilters')}</summary><div className="filter-grid"><label>{t('searchIn')}<select value={filtros.modo} onChange={e=>setFiltros({...filtros,modo:e.target.value})}><option value="todo">{t('all')}</option><option value="titulo">{t('title')}</option><option value="autor">{t('author')}</option></select></label><label>{t('format')}<select value={filtros.extension} onChange={e=>setFiltros({...filtros,extension:e.target.value})}>{EXTENSIONES.map(x=><option key={x} value={x}>{x?x.toUpperCase():t('any')}</option>)}</select></label><label>{t('language')}<select value={filtros.idioma} onChange={e=>setFiltros({...filtros,idioma:e.target.value})}>{LANGS.map(([id,es,en])=><option key={id} value={id}>{lang==='es'?es:en}</option>)}</select></label><label>{t('year')}<input inputMode="numeric" maxLength={4} value={filtros.anio} onChange={e=>setFiltros({...filtros,anio:e.target.value.replace(/\D/g,'')})} placeholder="2020"/></label></div></details>
      {busy&&<div className="status"><span className="spinner"/>{busy}</div>}
      <div className="results">{items.map(b=><article key={b.md5||b.zid}><div className="cover">{b.portada?<img src={b.portada} alt="" loading="lazy"/>:<BookOpen/>}</div><div className="book-info"><h2>{b.titulo}</h2><p>{b.autor}{b.anio?` · ${b.anio}`:''}{b.editorial?` · ${b.editorial}`:''}</p><div className="chips"><span>{b.extension?.toUpperCase()||'EBOOK'}</span>{b.tamano&&<span>{b.tamano}</span>}{b.idioma&&<span>{b.idioma}</span>}</div><button className="download" disabled={!!busy} onClick={()=>download(b)}><Download size={15}/>{t('save')}</button></div></article>)}</div>
      {more&&<button className="more" disabled={!!busy} onClick={()=>search(null,page+1)}>{t('more')}</button>}{!items.length&&!busy&&<div className="empty"><BookOpen/><p>{t('emptySearch')}</p></div>}
    </section>:tab==='biblioteca'?<section><h2 className="section-title">{t('savedTitle')} <small>{books.length} {t('files')}</small></h2>{books.length?<div className="results">{books.map(b=><article key={b.id}><div className="cover"><BookOpen/></div><div className="book-info"><h2>{b.titulo}</h2><p>{b.autor||(lang==='es'?'Autor no indicado':'Author not listed')}</p><div className="chips"><span>{b.extension.toUpperCase()}</span><span>{size(b.tamano)}</span></div><div className="actions"><button className="download" onClick={()=>openBook(b)}><ExternalLink size={15}/>{t('open')}</button><button className="download" onClick={()=>exportBook(b)}><Download size={15}/>{t('export')}</button><button className="remove" aria-label={lang==='es'?'Eliminar':'Delete'} onClick={async()=>{await removeBook(b.id);await refresh()}}><Trash2 size={16}/></button></div></div></article>)}</div>:<div className="empty"><Library/><p>{t('emptyLibrary')}</p><button onClick={()=>setTab('buscar')}>{t('searchBooks')}</button></div>}</section>:<section className="settings-page">
      <div className="settings-card"><h2>{lang==='es'?'Cuenta de Z-Library':'Z-Library account'}</h2><p>{lang==='es'?'Opcional. Tus datos se usan solo para iniciar sesión en este dispositivo.':'Optional. Your credentials are used only to sign in on this device.'}</p>{zAccount.connected?<div className="account-state"><span>{t('connected')}{zAccount.remaining!==null?` · ${zAccount.remaining} ${t('remaining')}`:''}</span><button className="remove" onClick={()=>{salirZ();setZAccount({connected:false,remaining:null});setMessage(lang==='es'?'Sesión local eliminada.':'Local session removed.')}}>{t('disconnect')}</button></div>:<form className="login settings-login" onSubmit={loginZ}><input type="email" required value={zEmail} onChange={e=>setZEmail(e.target.value)} placeholder={t('email')}/><input type="password" required value={zPassword} onChange={e=>setZPassword(e.target.value)} placeholder={t('password')}/><button disabled={!!busy}>{t('connect')}</button><small>{t('token')}</small></form>}</div>
      <div className="settings-card readify-card"><h2>{t('readifyTitle')}</h2><p>{t('readifyIntro')}</p><div className="invite-code"><span>{t('inviteCode')}</span><code>{READIFY_CODE}</code><button className="copy-code" onClick={async()=>{await navigator.clipboard?.writeText(READIFY_CODE);setMessage(lang==='es'?'C\u00f3digo copiado.':'Code copied.')}}>{t('copy')}</button></div><a className="download invite-link" href={READIFY_URL} target="_blank" rel="noreferrer"><ExternalLink size={15}/>{t('readifyLink')}</a><h3>{t('rewardTitle')}</h3><ol><li>{t('reward1')}</li><li>{t('reward2')}</li></ol></div>
      <div className="settings-card donate-card"><div className="donate-icon"><Bitcoin size={28}/></div><h2>{t('donationTitle')}</h2><p>{t('donationIntro')}</p>{BTC_ADDRESS?<div className="btc-address"><small>{t('btcLabel')}</small><code>{BTC_ADDRESS}</code><button className="download" onClick={copyAddress}>{t('copy')}</button></div>:<div className="btc-pending"><Bitcoin size={19}/><span>{t('btcPending')}</span></div>}</div>
    </section>}
    {message&&<div className="toast" role="status"><span>{message}</span>{lastDownloaded&&tab==='buscar'&&<button className="toast-open" onClick={()=>openBook(lastDownloaded)}>{t('open')}</button>}</div>}
    <footer><span><Wifi size={14}/>{t('localFiles')}</span><span><WifiOff size={14}/>{t('noAI')}</span></footer>
  </main>
}
createRoot(document.getElementById('root')).render(<App />)



