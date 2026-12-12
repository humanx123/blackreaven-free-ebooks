import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Bitcoin, Download, ExternalLink, Heart, Library, Search, Settings, Shield, Trash2, Upload, Wifi, WifiOff } from 'lucide-react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { bajarLibro, buscarLibgen, buscarZlib, buscarOpenLibrary, archivosInternetArchive, enlaceLibro, EXTENSIONES, entrarZ, salirZ, cuotaZ, conectadoZ, ZLIB_OFICIAL } from './repo/libros.js'
import { estadoTor, fijarTor, fijarTorFuente, preferenciasTor, nativo, torPedido, torPara, TorHttp } from './repo/red.js'
import './style.css'
const OpenFile = registerPlugin('OpenFile')

const DB = 'blackreaven-library-v1', STORE = 'books'
const BTC_ADDRESS = 'bc1qd9j45f4t0jwyhjhqh2kvz2cr7k8xye460rr2y7'
const XMR_ADDRESS = '84TEmurYAXaj88Qzzajxy7Hf8Kq9AwFzbh4bnRy3hfNZc9esUELyj3f6ayw3CZ8zA9DepG88wqLG13nuqs9io9C56DUt55D'
const USDC_ADDRESS = '0xAC30a9D7966571b210f3ad26786B56C83De3C12b'
const USDC_CONTRACT = '0xaf88d065e77c8cC2239327C5EDb3A432268e5831'
const READIFY_URL = 'https://app.readifyai.com/invite/READ-QEVBI?lang=es'
const READIFY_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.readin.app'
const ORBOT_IOS_URL = 'https://apps.apple.com/us/app/orbot/id1609461599'
const ONION_BROWSER_URL = 'https://apps.apple.com/us/app/onion-browser/id519296448'
const READIFY_CODE = 'READ-QEVBI'
const APP_VERSION = '1.0.0'
const GITHUB_RELEASES_API = 'https://api.github.com/repos/humanx123/blackreaven-free-ebooks/releases/latest'
const IOS_WEB = !Capacitor.isNativePlatform() && (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
const STR = {
  es: {
    search:'Buscar', library:'Mi biblioteca', donate:'Donar', settings:'Configuraci\u00f3n', open:'Abrir', tor:'Activar Tor', torOn:'Tor conectado', torWait:'Tor · esperando Orbot',
    eyebrow:'LECTURA LIBRE · DESCARGAS LOCALES', headline:'Encuentra tu próximo libro.', intro:'Busca en repositorios gratuitos y guarda tus archivos dentro del dispositivo. Sin cuenta en Blackreaven.',
    sourceLibgen:'Library Genesis', sourceZlib:'Z-Library', connected:'Z-Library conectada', remaining:'descargas restantes hoy', disconnect:'Desconectar',
    cancelLogin:'Cancelar inicio de sesión', connectZ:'Conectar cuenta opcional de Z-Library', email:'Correo', password:'Contraseña (no se guarda)', connect:'Conectar', token:'Solo se almacena el token de sesión en este dispositivo.',
    zOptional:'Opcional. Tus datos se usan solo para iniciar sesi\u00f3n en este dispositivo.', sessionRemoved:'Sesi\u00f3n local eliminada.',
    registerZ:'Registro oficial de Z-Library',
    placeholder:'Título, autor o ISBN', searchFilters:'Filtros de búsqueda', searchIn:'Buscar en', all:'Todo', title:'Título', author:'Autor', format:'Formato', any:'Cualquiera', language:'Idioma', year:'Año',
    save:'Guardar en mi dispositivo', more:'Cargar más resultados', emptySearch:'Busca un libro por título, autor o ISBN.', savedTitle:'Guardados en este dispositivo', files:'archivos', authorNA:'Autor no indicado', export:'Exportar archivo',
    emptyLibrary:'Tus descargas aparecerán aquí y se guardan solo en este dispositivo.', searchBooks:'Buscar libros', localFiles:'Archivos en almacenamiento interno del dispositivo', noAI:'Sin IA · sin traducción',
    torAndroid:'Tor está disponible en la APK Android con Orbot instalado.', direct:'Búsquedas en conexión directa.', installOrbot:'Instala Orbot para usar Tor y vuelve a esta app.', starting:'Orbot se está iniciando. Activa la conexión y vuelve aquí.', torActivated:'Tor activado para búsqueda y descarga.',
    torConfig:'Configuración de Tor · Orbot', torConfigIntro:'Elige en qué repositorios quieres enrutar las búsquedas y descargas por Tor. Instala Orbot y conéctalo para habilitarlo.', torLibgen:'Usar Tor en Library Genesis', torZlib:'Usar Tor en Z-Library', orbotOpen:'Abrir y configurar Orbot', orbotUnavailable:'La configuración de Tor solo está disponible en la APK Android.', orbotReady:'Orbot conectado', orbotNotReady:'Orbot instalado · sin conexión', orbotMissing:'Orbot no está instalado', torRepoSaved:'Preferencias de Tor guardadas.',
    webZlibNote:'La cuenta y la b\u00fasqueda de Z-Library est\u00e1n disponibles en Android. La versi\u00f3n web busca en Open Library.', sourceOpenLibrary:'Open Library - libros abiertos', webFindFiles:'Ver archivos disponibles', webArchiveNote:'La descarga se abre en Safari. Vuelve aqu\u00ed e importa el archivo desde Archivos para guardarlo localmente.', webArchiveLoading:'Buscando formatos abiertos...', webArchiveNone:'Esta copia no tiene formatos de descarga p\u00fablica.', webArchiveImport:'Importar el archivo descargado desde Archivos', webSearchOpenLibrary:'Buscar en Open Library', iosTorTitle:'Tor en iPhone con Orbot', iosTorIntro:'Instala Orbot desde App Store, ábrelo, inicia la conexión Tor y acepta el perfil VPN de iOS. Vuelve a Blackreaven cuando indique que está conectado.', iosTorScope:'En iOS Orbot enruta el tráfico mediante el túnel VPN del sistema. Blackreaven no puede activarlo, verificarlo ni elegir repositorios por separado; la conexión puede incluir otras apps.', iosTorCors:'La web busca en Open Library y muestra copias abiertas de Internet Archive. LibGen y Z-Library bloquean consultas de navegador. Descarga desde Internet Archive y luego importa el archivo desde Archivos.', iosOrbotLink:'Orbot en App Store', iosOnionLink:'Onion Browser (alternativa recomendada por Tor Project)', iosTorButton:'Configurar Tor', webSearchTitle:'Búsqueda externa', webSearchIntro:'El cat\u00e1logo web usa Open Library y copias abiertas de Internet Archive. Si no est\u00e1 disponible, descarga desde Open Library e importa el archivo desde Archivos.', webSearchLibgen:'Buscar en Library Genesis', webSearchZlib:'Buscar en Z-Library', importFile:'Importar desde Archivos', imported:'Libro guardado localmente', importError:'No se pudo importar el archivo.', webStoreNote:'Los libros se guardan en el almacenamiento local de este navegador. Añade Blackreaven a la pantalla de inicio para abrirlo como app web.',
    searching:'Buscando…', noResults:'No encontré resultados. Prueba otro término o quita filtros.', searchFailed:'Falló la búsqueda.', downloading:'Descargando', saved:'Guardado en la biblioteca interna', downloadFailed:'No se pudo descargar el archivo.', downloadOpen:'Abrir', downloadLibrary:'Ver en mi biblioteca', noReader:'No hay una app instalada que abra este formato. Prueba Readify AI.', readifyPlay:'Instalar Readify AI desde Play Store', readifySettings:'Ver código y opciones en Configuración', updateTitle:'Actualización de Blackreaven', updateCheck:'Buscar actualizaciones en GitHub', updateChecking:'Revisando GitHub…', updateCurrent:'Ya tienes la versión más reciente.', updateAvailable:'Hay una versión nueva disponible', updateDownload:'Descargar APK', updateError:'No se pudo consultar GitHub. Inténtalo de nuevo más tarde.',
    connecting:'Conectando con Z-Library…', sessionOn:'Sesión de Z-Library conectada en este dispositivo.', loginFailed:'No se pudo iniciar sesión.',
    donationTitle:'Apoya Blackreaven', donationIntro:'Si te sirve esta app, puedes apoyar su desarrollo con BTC, XMR o USDC en Arbitrum.',
    btcTitle:'Bitcoin', btcNetwork:'Red Bitcoin', xmrTitle:'Monero', xmrNetwork:'Red Monero', usdcTitle:'USDC', usdcNetwork:'Arbitrum One · USDC nativo (ERC-20)', usdcContract:'Contrato USDC oficial',
    btcLabel:'Dirección Bitcoin', xmrLabel:'Dirección Monero', usdcLabel:'Dirección USDC', openWallet:'Abrir billetera', walletError:'No se encontró una billetera compatible. Copia la dirección y ábrela en tu app de billetera.', copy:'Copiar', copied:'Dirección copiada.',
    readifyTitle:'Readify AI · invitación', readifyIntro:'Si quieres leer con voz de IA, prueba Readify AI con este enlace y código de invitación.', inviteCode:'Código', rewardTitle:'Beneficios indicados por la invitación', reward1:'Completa el registro: audio HD durante 7 días.', reward2:'Tu amigo escucha durante 10 minutos: 1 cupo de clonación de voz.', readifyLink:'Abrir Readify AI', openError:'No se pudo abrir el archivo en otra aplicación.',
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
    torConfig:'Tor settings · Orbot', torConfigIntro:'Choose which repositories should route searches and downloads through Tor. Install Orbot and connect it to enable Tor.', torLibgen:'Use Tor with Library Genesis', torZlib:'Use Tor with Z-Library', orbotOpen:'Open and configure Orbot', orbotUnavailable:'Tor settings are available only in the Android app.', orbotReady:'Orbot connected', orbotNotReady:'Orbot installed · not connected', orbotMissing:'Orbot is not installed', torRepoSaved:'Tor preferences saved.',
    iosTorTitle:'Tor on iPhone with Orbot', iosTorIntro:'Install Orbot from the App Store, open it, start the Tor connection, and approve the iOS VPN profile. Return to Blackreaven when Orbot shows connected. Imported files stay in this browser; clearing its data may remove them.', iosTorScope:'On iOS, Orbot routes traffic through the system VPN tunnel. Blackreaven cannot start it, verify it, or select repositories individually; the tunnel may include other apps.', iosTorCors:'The web app searches Open Library and shows open copies from Internet Archive. LibGen and Z-Library block browser queries. Download the file from Internet Archive, then import it from Files.', iosOrbotLink:'Orbot on the App Store', iosOnionLink:'Onion Browser (Tor Project recommendation)', iosTorButton:'Set up Tor', webSearchTitle:'Search outside the app', webSearchIntro:'The web catalog uses Open Library and open copies from Internet Archive. If it is unavailable, open Open Library, download there, and import the file from Files.', webZlibNote:'Z-Library sign-in and search are available in the Android app. The web app searches Open Library.', sourceOpenLibrary:'Open Library - open books', webFindFiles:'Show available files', webArchiveNote:'The download opens in Safari. Return here and use Import from Files to save it locally.', webArchiveLoading:'Checking open formats...', webArchiveNone:'No public download formats are available for this copy.', webArchiveImport:'Import the downloaded file from Files', webSearchOpenLibrary:'Search Open Library', webSearchLibgen:'Search Library Genesis', webSearchZlib:'Search Z-Library', importFile:'Import from Files', imported:'Book saved locally', importError:'Could not import this file.', webStoreNote:'Books are stored in this browser’s local storage. Add Blackreaven to your Home Screen to use it like a web app.',
    searching:'Searching…', noResults:'No results found. Try another term or remove filters.', searchFailed:'Search failed.', downloading:'Downloading', saved:'Saved to your local library', downloadFailed:'Could not download the file.', downloadOpen:'Open', downloadLibrary:'View my library', noReader:'No installed app can open this format. Try Readify AI.', readifyPlay:'Get Readify AI on Google Play', readifySettings:'See invite code and options in Settings', updateTitle:'Blackreaven updates', updateCheck:'Check GitHub for updates', updateChecking:'Checking GitHub…', updateCurrent:'You already have the latest version.', updateAvailable:'A new version is available', updateDownload:'Download APK', updateError:'Could not check GitHub. Please try again later.',
    connecting:'Connecting to Z-Library…', sessionOn:'Z-Library session connected on this device.', loginFailed:'Could not sign in.',
    zOptional:'Optional. Your details are used only to sign in on this device.', sessionRemoved:'Local session removed.',
    registerZ:'Official Z-Library registration',
    donationTitle:'Support Blackreaven', donationIntro:'If this app is useful to you, support its development with BTC, XMR, or USDC on Arbitrum.',
    btcTitle:'Bitcoin', btcNetwork:'Bitcoin network', xmrTitle:'Monero', xmrNetwork:'Monero network', usdcTitle:'USDC', usdcNetwork:'Arbitrum One · native USDC (ERC-20)', usdcContract:'Official USDC contract',
    btcLabel:'Bitcoin address', xmrLabel:'Monero address', usdcLabel:'USDC address', openWallet:'Open wallet', walletError:'No compatible wallet was found. Copy the address and open your wallet app.', copy:'Copy', copied:'Address copied.',
    readifyTitle:'Readify AI · invitation', readifyIntro:'For AI-voiced reading, try Readify AI with this invite link and code.', inviteCode:'Invite code', rewardTitle:'Rewards stated in the invitation', reward1:'Complete sign-up: HD audio for 7 days.', reward2:'Your friend listens for 10 minutes: 1 voice-cloning credit.', readifyLink:'Open Readify AI', openError:'Could not open this file in another app.',
  },
  zh: {
  "search": "搜索",
  "settings": "设置",
  "open": "打开",
  "donate": "捐赠",
  "library": "我的图书馆",
  "tor": "启用 Tor",
  "headline": "寻找你的下一本书。",
  "eyebrow": "开放阅读·本地下载",
  "sourceLibgen": "Library Genesis",
  "intro": "搜索免费电子书库，并将文件保存在设备中。无需 Blackreaven 账号。",
  "sourceZlib": "Z-Library",
  "torWait": "Tor · 等待 Orbot",
  "torOn": "Tor 已连接",
  "disconnect": "断开",
  "connectZ": "连接可选的 Z-Library 帐户",
  "email": "电子邮件",
  "cancelLogin": "取消登录",
  "remaining": "今日剩余下载次数",
  "password": "密码（未保存）",
  "connected": "已连接 Z-Library",
  "connect": "连接",
  "searchFilters": "搜索筛选",
  "searchIn": "搜索范围",
  "all": "全部",
  "title": "标题",
  "author": "作者",
  "format": "格式",
  "token": "此设备上仅存储会话令牌。",
  "any": "不限",
  "language": "语言",
  "year": "年",
  "placeholder": "书名、作者或 ISBN",
  "more": "加载更多结果",
  "save": "保存到我的设备",
  "savedTitle": "已保存在此设备上",
  "files": "文件",
  "emptySearch": "按标题、作者或 ISBN 搜索。",
  "authorNA": "作者未列出",
  "emptyLibrary": "您的下载将显示在此处并保留在此设备上。",
  "noAI": "无人工智能·无翻译",
  "export": "导出文件",
  "searchBooks": "搜索书籍",
  "localFiles": "该设备上存储的文件",
  "installOrbot": "安装 Orbot 以使用 Tor，然后返回此应用程序。",
  "torAndroid": "Tor 可在安装了 Orbot 的 Android APK 中使用。",
  "direct": "直接搜索。",
  "torConfig": "Tor settings · Orbot",
  "torActivated": "Tor 已启用用于搜索和下载。",
  "starting": "奥博特正在启动。启用连接并返回此处。",
  "orbotOpen": "打开并配置 Orbot",
  "torZlib": "将 Tor 与 Z-Library 结合使用",
  "torLibgen": "将 Tor 与 Library Genesis 结合使用",
  "torConfigIntro": "选择要通过 Tor 搜索和下载的书库。安装并连接 Orbot 后即可启用 Tor。",
  "orbotNotReady": "Orbot 已安装 · 未连接",
  "orbotMissing": "Orbot 未安装",
  "orbotReady": "已连接 Orbot",
  "orbotUnavailable": "Tor 设置仅在 Android 应用程序中可用。",
  "iosTorIntro": "从 App Store 安装 Orbot，打开它，启动 Tor 连接，然后批准 iOS VPN 配置文件。当 Orbot 显示已连接时返回 Blackreave。导入的文件保留在此浏览器中；清除其数据可能会删除它们。",
  "iosTorScope": "在 iOS 上，Orbot 通过系统 VPN 隧道路由流量。 Blackreaven 无法启动、验证或单独选择存储库；隧道可能包含其他应用程序。",
  "iosTorTitle": "使用 Orbot 在 iPhone 上使用 Tor",
  "torRepoSaved": "Tor 首选项已保存。",
  "iosOrbotLink": "App Store 上的 Orbot",
  "iosTorButton": "设置 Tor",
  "iosOnionLink": "洋葱浏览器（Tor 项目推荐）",
  "iosTorCors": "该网络应用程序搜索开放图书馆并显示互联网档案馆中的开放副本。 LibGen 和 Z-Library 阻止浏览器查询。从 Internet Archive 下载文件，然后从文件导入。",
  "webSearchIntro": "网络目录使用开放图书馆和互联网档案馆的开放副本。如果不可用，请打开“开放库”，在那里下载，然后从“文件”导入文件。",
  "webZlibNote": "Android 应用程序中提供 Z-Library 登录和搜索。 Web 应用程序搜索 Open Library。",
  "sourceOpenLibrary": "Open Library - open books",
  "webSearchTitle": "在应用程序外搜索",
  "webArchiveLoading": "正在检查开放格式...",
  "webFindFiles": "显示可用文件",
  "webArchiveNone": "此副本没有可用的公共下载格式。",
  "webArchiveNote": "下载将在 Safari 中打开。返回此处并使用从文件导入将其保存在本地。",
  "webSearchOpenLibrary": "搜索开放图书馆",
  "webSearchZlib": "搜索 Z-Library",
  "webSearchLibgen": "搜索图书馆创世记",
  "webArchiveImport": "从文件导入下载的文件",
  "imported": "本地保存的图书",
  "importFile": "从文件导入",
  "searching": "正在寻找...",
  "webStoreNote": "书籍存储在该浏览器的本地存储中。将 Blackreaven 添加到您的主屏幕，以像网络应用程序一样使用它。",
  "downloading": "正在下载",
  "searchFailed": "搜索失败。",
  "importError": "无法导入该文件。",
  "saved": "保存到您本地的图书馆",
  "noResults": "没有找到结果。尝试其他术语或删除过滤器。",
  "downloadOpen": "打开",
  "downloadLibrary": "查看我的图书馆",
  "readifyPlay": "在 Google Play 上获取 Readify AI",
  "noReader": "没有安装的应用程序可以打开此格式。尝试 Readify AI。",
  "downloadFailed": "无法下载该文件。",
  "readifySettings": "查看“设置”中的邀请码和选项",
  "updateTitle": "黑利文更新",
  "updateCheck": "检查 GitHub 是否有更新",
  "updateChecking": "检查 GitHub...",
  "updateDownload": "下载APK",
  "updateCurrent": "您已经拥有最新版本。",
  "updateAvailable": "有新版本可用",
  "sessionOn": "此设备上连接的 Z-Library 会话。",
  "connecting": "正在连接到 Z-Library...",
  "updateError": "无法检查 GitHub。请稍后重试。",
  "zOptional": "选修的。您的详细信息仅用于登录此设备。",
  "sessionRemoved": "本地会话已​​删除。",
  "donationTitle": "支持布莱克雷文",
  "loginFailed": "无法登录。",
  "btcTitle": "Bitcoin",
  "xmrTitle": "Monero",
  "registerZ": "官方 Z-Library 注册",
  "usdcTitle": "USDC",
  "donationIntro": "如果此应用程序对您有用，请在 Arbitrum 上使用 BTC、XMR 或 USDC 支持其开发。",
  "usdcNetwork": "仲裁一·原生USDC（ERC-20）",
  "usdcContract": "USDC 官方合约",
  "btcLabel": "比特币地址",
  "xmrNetwork": "门罗币网络",
  "btcNetwork": "比特币网络",
  "xmrLabel": "门罗币地址",
  "usdcLabel": "USDC地址",
  "copy": "复制",
  "walletError": "未找到兼容的钱包。复制地址并打开您的钱包应用程序。",
  "openWallet": "打开钱包",
  "inviteCode": "邀请码",
  "readifyTitle": "Readify AI · invitation",
  "copied": "地址已复制。",
  "rewardTitle": "邀请函中注明的奖励",
  "reward1": "完成注册：7 天高清音频。",
  "readifyIntro": "对于 AI 语音阅读，请使用此邀请链接和代码尝试 Readify AI。",
  "reward2": "您的朋友听了 10 分钟：1 个语音克隆积分。",
  "readifyLink": "Open Readify AI",
  "openError": "无法在其他应用程序中打开此文件。"
}
}
function dbOpen() { return new Promise((resolve,reject)=>{ const req=indexedDB.open(DB,1); req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'}); req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error) }) }
async function allBooks(){const db=await dbOpen();return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve(r.result.sort((a,b)=>b.saved-a.saved));r.onerror=()=>reject(r.error)})}
async function putBook(book){const db=await dbOpen();return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).put(book);r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
async function removeBook(id){const db=await dbOpen();return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).delete(id);r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
const size=(n)=>n<1048576?`${Math.max(1,Math.round(n/1024))} KB`:`${(n/1048576).toFixed(1)} MB`
const extSafe=(e)=>/^[a-z0-9]{1,8}$/i.test(e||'')?e.toLowerCase():'bin'
const LANGS=[['','Cualquiera','Any','不限'],['es','Español','Spanish','西班牙语'],['en','Inglés','English','英语'],['pt','Portugués','Portuguese','葡萄牙语'],['fr','Francés','French','法语'],['de','Alemán','German','德语'],['it','Italiano','Italian','意大利语'],['ru','Ruso','Russian','俄语'],['zh','Chino','Chinese','中文'],['ca','Catalán','Catalan','加泰罗尼亚语']]

function App(){
  const [lang,setLang]=useState(()=>{const saved=localStorage.getItem('blackreaven-language-v2');if(['en','es','zh'].includes(saved))return saved;if(localStorage.getItem('blackreaven-language')==='en')return 'en';const requested=new URLSearchParams(location.search).get('lang');return ['es','en','zh'].includes(requested)?requested:'en'}), t=(key)=>STR[lang][key]||key
  const [tab,setTab]=useState(()=>{const v=new URLSearchParams(location.search).get('view');return ['buscar','biblioteca','ajustes'].includes(v)?v:'buscar'}),[lastDownloaded,setLastDownloaded]=useState(null),[downloadNotice,setDownloadNotice]=useState(null),[readerHelpId,setReaderHelpId]=useState(null),[updateInfo,setUpdateInfo]=useState(null),[webSearchFallback,setWebSearchFallback]=useState(null),[fuente,setFuente]=useState(()=>Capacitor.isNativePlatform()?'libgen':'openlibrary'),[archiveFiles,setArchiveFiles]=useState({}),[q,setQ]=useState('')
  const [filtros,setFiltros]=useState({modo:'todo',temas:['libros'],extension:'',idioma:'',anio:''})
  const [tor,setTor]=useState({pedido:torPedido(),instalado:false,listo:false}),[torRepos,setTorRepos]=useState(()=>preferenciasTor()),[items,setItems]=useState([]),[books,setBooks]=useState([]),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[page,setPage]=useState(1),[more,setMore]=useState(false)
  const [zLogin,setZLogin]=useState(false),[zEmail,setZEmail]=useState(''),[zPassword,setZPassword]=useState(''),[zAccount,setZAccount]=useState({connected:conectadoZ(),remaining:null})
  const refresh=async()=>setBooks(await allBooks())
  useEffect(()=>{localStorage.setItem('blackreaven-language-v2',lang);document.documentElement.lang=lang==='zh'?'zh-CN':lang},[lang])
  useEffect(()=>{refresh();const poll=()=>estadoTor().then(s=>setTor(old=>({...old,...s}))).catch(()=>{});poll();const timer=setInterval(poll,2500);if(IOS_WEB){navigator.storage?.persist?.().catch(()=>{});if('serviceWorker'in navigator&&location.pathname.includes('/app/'))navigator.serviceWorker.register('./sw.js').catch(()=>{})}return()=>clearInterval(timer)},[])
  useEffect(()=>{const id=setTimeout(()=>setMessage(''),4200);return()=>clearTimeout(id)},[message])
  const toggleTor=async()=>{
    if(!nativo()){if(IOS_WEB){setTab('ajustes');setMessage(t('iosTorIntro'))}else setMessage(t('torAndroid'));return}
    if(tor.pedido){fijarTor(false);setTorRepos({libgen:false,zlib:false});setTor(s=>({...s,pedido:false}));setMessage(t('direct'));return}
    if(!tor.instalado){await TorHttp.instalar().catch(()=>{});setMessage(t('installOrbot'));return}
    fijarTor(true);setTorRepos({libgen:true,zlib:true});setTor(s=>({...s,pedido:true}));if(!tor.listo){await TorHttp.iniciar({abrir:true}).catch(()=>{});setMessage(t('starting'))}else setMessage(t('torActivated'))
  }
  const changeTorRepo=(source,value)=>{fijarTorFuente(source,value);const next={...torRepos,[source]:value};setTorRepos(next);setTor(s=>({...s,pedido:nativo()&&(next.libgen||next.zlib)}));setMessage(t('torRepoSaved'))}
  const configureOrbot=async()=>{if(!nativo()){setMessage(t('orbotUnavailable'));return}try{if(!tor.instalado){await TorHttp.instalar();setMessage(t('installOrbot'));return}await TorHttp.iniciar({abrir:true});setMessage(tor.listo?t('torActivated'):t('starting'))}catch{setMessage(t('installOrbot'))}}
  const search=async(e,p=1)=>{
    e?.preventDefault();if(!q.trim())return;setBusy(t('searching'));setWebSearchFallback(null)
    try{const r=fuente==='openlibrary'?await buscarOpenLibrary(q,{...filtros,pagina:p}):fuente==='libgen'?await buscarLibgen(q,{...filtros,pagina:p}):await buscarZlib(q,{...filtros,pagina:p});setItems(old=>p>1?[...old,...r.libros.filter(b=>!old.some(x=>(x.md5||x.zid||x.openlibraryId)===(b.md5||b.zid||b.openlibraryId)))]:r.libros);setPage(p);setMore(r.hayMas);if(!r.libros.length&&p===1)setMessage(t('noResults'))}
    catch(err){setMessage(err.message||t('searchFailed'));if(!nativo())setWebSearchFallback({term:q,source:fuente})}finally{setBusy('')}
  }
  const loadArchiveFiles=async(book)=>{const key=book.openlibraryId;setArchiveFiles(old=>({...old,[key]:{loading:true,files:[]}}));try{let files=[];for(const ia of (book.iaIds||[]).slice(0,3)){files=await archivosInternetArchive(ia);if(files.length)break}setArchiveFiles(old=>({...old,[key]:{loading:false,files}}))}catch(e){setArchiveFiles(old=>({...old,[key]:{loading:false,files:[],error:e.message}}))}}
  const download=async(book)=>{
    const id=book.md5||book.zid;setBusy(`${t('downloading')} ${book.titulo}…`);setDownloadNotice({id,status:'loading',text:`${t('downloading')} ${book.titulo}…`})
    try{const{url,via}=await enlaceLibro(book);const bytes=await bajarLibro(url,{tor:via.toLowerCase().includes('libgen')?torPara('libgen'):torPara('zlib')});const name=`${String(book.titulo||'ebook').replace(/[\\/:*?"<>|]/g,'_').slice(0,100)}.${extSafe(book.extension)}`;const item={id,nombre:name,titulo:book.titulo,autor:book.autor||'',extension:extSafe(book.extension),bytes,tamano:bytes.byteLength,via,saved:Date.now(),origen:book.fuente};await putBook(item);await refresh();setLastDownloaded(item);setDownloadNotice({id,status:'done',text:`${t('saved')} · ${via}`,item})}catch(err){setDownloadNotice({id,status:'error',text:err.message||t('downloadFailed')})}finally{setBusy('')}
  }
  const mimeFor=(book)=>({pdf:'application/pdf',epub:'application/epub+zip',mobi:'application/x-mobipocket-ebook',azw3:'application/vnd.amazon.ebook',txt:'text/plain',html:'text/html'}[book.extension]||'application/octet-stream')
  const importLocal=async(file)=>{if(!file)return;try{const extension=extSafe(file.name.split('.').pop()),id=`import-${crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)}`,title=file.name.replace(/\.[^.]+$/,'');const item={id,nombre:file.name,titulo:title,autor:'',extension,bytes:await file.arrayBuffer(),tamano:file.size,via:'Files',saved:Date.now(),origen:'import'};await putBook(item);await refresh();setLastDownloaded(item);setMessage(t('imported'));setTab('biblioteca')}catch{setMessage(t('importError'))}finally{const input=document.getElementById('local-file-input');if(input)input.value=''}}
  const openExternal=async(url)=>{try{if(Capacitor.isNativePlatform())await OpenFile.abrirEnlace({url});else window.open(url,'_blank','noopener,noreferrer')}catch{setMessage(t('openError'))}}
  const openBook=async(book)=>{try{if(Capacitor.isNativePlatform()){const bytes=book.bytes instanceof Uint8Array?book.bytes:new Uint8Array(book.bytes);let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));await OpenFile.abrir({name:book.nombre,mime:mimeFor(book),base64:btoa(binary)});setReaderHelpId(null);return}const url=URL.createObjectURL(new Blob([book.bytes],{type:mimeFor(book)}));const win=window.open(url,'_blank');if(!win){const a=document.createElement('a');a.href=url;a.download=book.nombre;a.click()}setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(err){if(String(err?.message||err).includes('NO_COMPATIBLE_READER'))setReaderHelpId(book.id);else setMessage(err.message||t('openError'))}}
  const externalSearchUrl=(source,term)=>source==='openlibrary'?`https://openlibrary.org/search?q=${encodeURIComponent(term)}`:source==='libgen'?`https://libgen.li/index.php?req=${encodeURIComponent(term)}&columns%5B%5D=t&columns%5B%5D=a&objects%5B%5D=f&objects%5B%5D=e&objects%5B%5D=s&objects%5B%5D=a&objects%5B%5D=p&objects%5B%5D=w&topics%5B%5D=l&filesuns=all&res=50&page=1`:`https://z-library.sk/s/${encodeURIComponent(term)}`
  const checkForUpdate=async()=>{setUpdateInfo({status:'checking'});try{const r=await fetch(GITHUB_RELEASES_API,{headers:{Accept:'application/vnd.github+json'}});if(!r.ok)throw new Error(String(r.status));const release=await r.json();const asset=release.assets?.find(a=>/Blackreaven-for-free-eBooks-.*\.apk$/i.test(a.name));const latest=String(release.tag_name||'').replace(/^v/i,'');const newer=latest.split('.').map(Number),current=APP_VERSION.split('.').map(Number);const available=newer.some((n,i)=>n>(current[i]||0)&&newer.slice(0,i).every((x,j)=>x===(current[j]||0)));if(!asset)throw new Error('APK asset missing');setUpdateInfo({status:available?'available':'current',version:latest,url:asset.browser_download_url})}catch{setUpdateInfo({status:'error'})}}
  const exportBook=(book)=>{const url=URL.createObjectURL(new Blob([book.bytes],{type:mimeFor(book)}));const a=document.createElement('a');a.href=url;a.download=book.nombre;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
  const loginZ=async(e)=>{e.preventDefault();setBusy(t('connecting'));try{const session=await entrarZ(zEmail,zPassword);setZPassword('');setZAccount({connected:true,remaining:session.restantes??null});setZLogin(false);setMessage(t('sessionOn'))}catch(err){setMessage(err.message||t('loginFailed'))}finally{setBusy('')}}
  const copyAddress=async(address)=>{try{await navigator.clipboard.writeText(address);setMessage(t('copied'))}catch{setMessage(t('copied'))}}
  const openWallet=async(uri)=>{try{if(Capacitor.isNativePlatform()){await OpenFile.abrirBilletera({uri});return}location.href=uri}catch{setMessage(t('walletError'))}}
  const walletCard=(title,network,address,uri,label=title,contract=false)=><div className="wallet-method" key={label}><div className="wallet-title"><strong>{title}</strong><span>{network}</span></div><small>{label}</small><code>{address}</code><div className="wallet-actions"><button className="download" onClick={()=>copyAddress(address)}>{t('copy')}</button><button className="download" onClick={()=>openWallet(uri)}>{t('openWallet')}</button></div>{contract&&<small className="wallet-contract">{t('usdcContract')}: <code>{USDC_CONTRACT}</code></small>}</div>
  return <main>
    <header><div className="brand"><img className="mark" src="./blackreaven-raven-logo.png" alt="Blackreaven raven, key and books"/><div><strong>Blackreaven</strong><small>for free e-Books</small></div></div><div className="head-actions"><select className="lang" value={lang} onChange={e=>setLang(e.target.value)} aria-label={lang==='es'?'Idioma':lang==='zh'?'语言':'Language'}><option value="en">EN</option><option value="es">ES</option><option value="zh">中文</option></select><button className={`tor ${tor.pedido&&tor.listo?'on':''}`} onClick={()=>IOS_WEB?setTab('ajustes'):toggleTor()}><Shield size={17}/>{IOS_WEB?t('iosTorButton'):tor.pedido?tor.listo?t('torOn'):t('torWait'):t('tor')}</button></div></header>
    <div className="intro"><span className="eyebrow">{t('eyebrow')}</span><h1>{t('headline')}</h1><p>{t('intro')}</p></div>
    <nav><button className={tab==='buscar'?'selected':''} onClick={()=>setTab('buscar')}><Search size={16}/>{t('search')}</button><button className={tab==='biblioteca'?'selected':''} onClick={()=>{setTab('biblioteca');refresh()}}><Library size={16}/>{t('library')} <span>{books.length}</span></button><button className={tab==='ajustes'?'selected':''} onClick={()=>setTab('ajustes')}><Settings size={16}/>{t('settings')}</button></nav>
    {tab==='buscar'?<section>
      <div className="sources">{(nativo()?[['libgen',t('sourceLibgen')],['zlib',t('sourceZlib')]]:[['openlibrary',t('sourceOpenLibrary')]]).map(([id,label])=><button key={id} className={fuente===id?'active':''} onClick={()=>{setFuente(id);setItems([])}}>{label}</button>)}</div>

      <form className="search" onSubmit={search}><Search size={19}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={t('placeholder')}/><button disabled={!!busy||q.trim().length<2}>{t('search')}</button></form>
      {webSearchFallback&&<div className="web-search-fallback"><b>{t('webSearchTitle')}</b><p>{t('webSearchIntro')}</p><div className="ios-tor-links"><a className="download" href={externalSearchUrl('libgen',webSearchFallback.term)} target="_blank" rel="noreferrer">{t('webSearchLibgen')} ↗</a><a className="remove" href={externalSearchUrl('zlib',webSearchFallback.term)} target="_blank" rel="noreferrer">{t('webSearchZlib')} ↗</a><button className="remove" onClick={()=>{setTab('biblioteca');refresh();setTimeout(()=>document.getElementById('local-file-input')?.click(),100)}}>{t('importFile')}</button></div></div>}
      <details className="filters"><summary>{t('searchFilters')}</summary><div className="filter-grid"><label>{t('searchIn')}<select value={filtros.modo} onChange={e=>setFiltros({...filtros,modo:e.target.value})}><option value="todo">{t('all')}</option><option value="titulo">{t('title')}</option><option value="autor">{t('author')}</option></select></label>{nativo()&&<label>{t('format')}<select value={filtros.extension} onChange={e=>setFiltros({...filtros,extension:e.target.value})}>{EXTENSIONES.map(x=><option key={x} value={x}>{x?x.toUpperCase():t('any')}</option>)}</select></label>}<label>{t('language')}<select value={filtros.idioma} onChange={e=>setFiltros({...filtros,idioma:e.target.value})}>{LANGS.map(([id,es,en,zh])=><option key={id} value={id}>{lang==='es'?es:lang==='zh'?zh:en}</option>)}</select></label><label>{t('year')}<input inputMode="numeric" maxLength={4} value={filtros.anio} onChange={e=>setFiltros({...filtros,anio:e.target.value.replace(/\D/g,'')})} placeholder="2020"/></label></div></details>
      {busy&&<div className="status"><span className="spinner"/>{busy}</div>}
      <div className="results">{items.map(b=>{const id=b.md5||b.zid||b.openlibraryId,n=downloadNotice?.id===id,savedBook=books.find(x=>x.id===id),af=archiveFiles[b.openlibraryId];return <article key={id}><div className="cover">{b.portada?<img src={b.portada} alt="" loading="lazy"/>:<BookOpen/>}</div><div className="book-info"><h2>{b.titulo}</h2><p>{b.autor}{b.anio?` · ${b.anio}`:''}{b.editorial?` · ${b.editorial}`:''}</p><div className="chips"><span>{b.extension?.toUpperCase()||'EBOOK'}</span>{b.tamano&&<span>{b.tamano}</span>}{b.idioma&&<span>{b.idioma}</span>}</div>{b.fuente==='openlibrary'?<div className="book-actions"><button className="download" onClick={()=>loadArchiveFiles(b)} disabled={!b.openAccess||af?.loading}><Download size={15}/>{af?.loading?t('webArchiveLoading'):t('webFindFiles')}</button><a className="open-inline" href={b.iaIds?.[0]?`https://archive.org/details/${encodeURIComponent(b.iaIds[0])}`:`https://openlibrary.org${b.openlibraryKey}`} target="_blank" rel="noreferrer"><ExternalLink size={15}/>{t('open')}</a></div>:<div className="book-actions"><button className="download" disabled={!!busy} onClick={()=>download(b)}><Download size={15}/>{t('save')}</button><button className="open-inline" disabled={!savedBook} onClick={()=>savedBook&&openBook(savedBook)}><ExternalLink size={15}/>{t('downloadOpen')}</button></div>}{b.fuente==='openlibrary'&&af&&!af.loading&&<div className="archive-files"><p>{af.error||(!af.files.length?t('webArchiveNone'):t('webArchiveNote'))}</p>{af.files.map(f=><a key={f.name} href={f.url} target="_blank" rel="noreferrer">{f.extension.toUpperCase()} - {f.name} - {size(f.size)}</a>)}{af.files.length>0&&<button className="remove" onClick={()=>{setTab('biblioteca');refresh();setTimeout(()=>document.getElementById('local-file-input')?.click(),100)}}>{t('webArchiveImport')}</button>}</div>}</div>{readerHelpId===id&&<div className="reader-help"><strong>{t('noReader')}</strong><p>{t('inviteCode')}: <code>{READIFY_CODE}</code></p><div className="download-dialog-actions"><button className="download" onClick={()=>openExternal(READIFY_PLAY_URL)}><ExternalLink size={14}/>{t('readifyPlay')}</button><button className="remove" onClick={()=>setTab('ajustes')}>{t('readifySettings')}</button></div></div>}{n&&<div className={`download-dialog ${downloadNotice.status}`} role="status"><span>{downloadNotice.status==='loading'&&<span className="spinner"/>}{downloadNotice.text}</span>{downloadNotice.status==='done'&&<div className="download-dialog-actions"><button className="download" onClick={()=>openBook(downloadNotice.item)}><ExternalLink size={14}/>{t('downloadOpen')}</button><button className="remove" onClick={()=>{setTab('biblioteca');refresh()}}>{t('downloadLibrary')}</button></div>}</div>}</article>})}</div>
      {more&&<button className="more" disabled={!!busy} onClick={()=>search(null,page+1)}>{t('more')}</button>}{!items.length&&!busy&&<div className="empty"><BookOpen/><p>{t('emptySearch')}</p></div>}
    </section>:tab==='biblioteca'?<section><div className="library-import"><button className="download" onClick={()=>document.getElementById('local-file-input')?.click()}><Upload size={15}/>{t('importFile')}</button><input id="local-file-input" type="file" accept=".pdf,.epub,.mobi,.azw3,.fb2,.djvu,.txt,.html,.htm,application/pdf,application/epub+zip,text/plain" hidden onChange={e=>importLocal(e.target.files?.[0])}/></div><h2 className="section-title">{t('savedTitle')} <small>{books.length} {t('files')}</small></h2>{books.length?<div className="results">{books.map(b=><article key={b.id}><div className="cover"><BookOpen/></div><div className="book-info"><h2>{b.titulo}</h2><p>{b.autor||(lang==='es'?'Autor no indicado':'Author not listed')}</p><div className="chips"><span>{b.extension.toUpperCase()}</span><span>{size(b.tamano)}</span></div><div className="actions"><button className="download" onClick={()=>openBook(b)}><ExternalLink size={15}/>{t('open')}</button><button className="download" onClick={()=>exportBook(b)}><Download size={15}/>{t('export')}</button><button className="remove" aria-label={lang==='es'?'Eliminar':'Delete'} onClick={async()=>{await removeBook(b.id);await refresh()}}><Trash2 size={16}/></button></div></div></article>)}</div>:<div className="empty"><Library/><p>{t('emptyLibrary')}</p><button onClick={()=>setTab('buscar')}>{t('searchBooks')}</button></div>}</section>:<section className="settings-page">
      {nativo()?<div className="settings-card update-card"><h2>{t('updateTitle')} · v{APP_VERSION}</h2><button className="download" onClick={checkForUpdate} disabled={updateInfo?.status==='checking'}><Download size={15}/>{t('updateCheck')}</button>{updateInfo?.status==='checking'&&<p>{t('updateChecking')}</p>}{updateInfo?.status==='current'&&<p>{t('updateCurrent')} · v{updateInfo.version}</p>}{updateInfo?.status==='error'&&<p>{t('updateError')}</p>}{updateInfo?.status==='available'&&<div className="update-found"><p>{t('updateAvailable')} · v{updateInfo.version}</p><button className="download" onClick={()=>openExternal(updateInfo.url)}><ExternalLink size={15}/>{t('updateDownload')}</button><small>{lang==='es'?'Android pedirá permiso para instalar la APK descargada.':'Android will ask you to allow installation of the downloaded APK.'}</small></div>}</div>:<div className="settings-card update-card"><h2>{t('webUpdateTitle')}</h2><p>{t('webUpdateInfo')}</p></div>}
      {IOS_WEB&&<div className="settings-card ios-tor-card"><h2>{t('iosTorTitle')}</h2><p>{t('iosTorIntro')}</p><ol><li>{lang==='es'?'Instala Orbot desde App Store.':'Install Orbot from the App Store.'}</li><li>{lang==='es'?'En Orbot pulsa Start y aprueba la configuración VPN de iOS.':'In Orbot, tap Start and approve the iOS VPN configuration.'}</li><li>{lang==='es'?'Espera a que Orbot indique conexión y vuelve a esta pestaña.':'Wait for Orbot to show connected, then return to this tab.'}</li></ol><p className="ios-tor-scope">{t('iosTorScope')}</p><div className="ios-tor-links"><button className="download" onClick={()=>openExternal(ORBOT_IOS_URL)}><ExternalLink size={15}/>{t('iosOrbotLink')}</button><button className="remove" onClick={()=>openExternal(ONION_BROWSER_URL)}>{t('iosOnionLink')}</button></div><p className="ios-tor-note">{t('iosTorCors')}</p></div>}
      {!IOS_WEB&&<div className="settings-card tor-config"><div className="tor-config-heading"><div><h2>{t('torConfig')}</h2><p>{t('torConfigIntro')}</p></div><span className={'tor-state '+(tor.listo?'ready':'')}>{!nativo()?t('orbotUnavailable'):tor.listo?t('orbotReady'):tor.instalado?t('orbotNotReady'):t('orbotMissing')}</span></div><label className="tor-option"><input type="checkbox" checked={torRepos.libgen} disabled={!nativo()} onChange={e=>changeTorRepo('libgen',e.target.checked)}/><span>{t('torLibgen')}</span></label><label className="tor-option"><input type="checkbox" checked={torRepos.zlib} disabled={!nativo()} onChange={e=>changeTorRepo('zlib',e.target.checked)}/><span>{t('torZlib')}</span></label><button className="download orbot-button" onClick={configureOrbot}><Shield size={15}/>{nativo()&&!tor.instalado?t('installOrbot'):t('orbotOpen')}</button></div>}
      {nativo()?<div className="settings-card"><h2>{lang==='es'?'Cuenta de Z-Library':'Z-Library account'}</h2><p>{t('zOptional')}</p>{zAccount.connected?<div className="account-state"><span>{t('connected')}{zAccount.remaining!==null?` · ${zAccount.remaining} ${t('remaining')}`:''}</span><button className="remove" onClick={()=>{salirZ();setZAccount({connected:false,remaining:null});setMessage(t('sessionRemoved'))}}>{t('disconnect')}</button></div>:<form className="login settings-login" onSubmit={loginZ}><input type="email" required value={zEmail} onChange={e=>setZEmail(e.target.value)} placeholder={t('email')}/><input type="password" required value={zPassword} onChange={e=>setZPassword(e.target.value)} placeholder={t('password')}/><button disabled={!!busy}>{t('connect')}</button><small>{t('token')}</small></form>}<a className="download register-link" href={`${ZLIB_OFICIAL}/register`} target="_blank" rel="noreferrer"><ExternalLink size={15}/>{t('registerZ')}</a></div> : <div className="settings-card"><h2>Z-Library</h2><p>{t('webZlibNote')}</p></div>}
      <div className="settings-card readify-card"><h2>{t('readifyTitle')}</h2><p>{t('readifyIntro')}</p><div className="invite-code"><span>{t('inviteCode')}</span><code>{READIFY_CODE}</code><button className="copy-code" onClick={async()=>{await navigator.clipboard?.writeText(READIFY_CODE);setMessage(lang==='es'?'C\u00f3digo copiado.':lang==='zh'?'\u5df2\u590d\u5236\u9080\u8bf7\u7801':'Code copied.')}}>{t('copy')}</button></div><a className="download invite-link" href={READIFY_URL} target="_blank" rel="noreferrer"><ExternalLink size={15}/>{t('readifyLink')}</a><h3>{t('rewardTitle')}</h3><ol><li>{t('reward1')}</li><li>{t('reward2')}</li></ol></div>
      <div className="settings-card donate-card"><div className="donate-icon"><Bitcoin size={28}/></div><h2>{t('donationTitle')}</h2><p>{t('donationIntro')}</p><div className="wallet-list">
        {walletCard(t('btcTitle'),t('btcNetwork'),BTC_ADDRESS,`bitcoin:${BTC_ADDRESS}?label=Blackreaven&message=Donation`,t('btcLabel'))}
        {walletCard(t('xmrTitle'),t('xmrNetwork'),XMR_ADDRESS,`monero:${XMR_ADDRESS}?tx_description=Donation%20to%20Blackreaven`,t('xmrLabel'))}
        {walletCard(t('usdcTitle'),t('usdcNetwork'),USDC_ADDRESS,`ethereum:${USDC_CONTRACT}@42161/transfer?address=${USDC_ADDRESS}`,t('usdcLabel'),true)}
      </div></div>
    </section>}
    {message&&<div className="toast" role="status"><span>{message}</span>{lastDownloaded&&tab==='buscar'&&<button className="toast-open" onClick={()=>openBook(lastDownloaded)}>{t('open')}</button>}</div>}
    <footer><span><Wifi size={14}/>{t('localFiles')}</span><span><WifiOff size={14}/>{t('noAI')}</span><span className="made-by">Made by xHumanx &amp; AI · Hecho xHumanx &amp; IA</span></footer>
  </main>
}
createRoot(document.getElementById('root')).render(<App />)



