// Texto en español → fonemas (AFI) para Kokoro, con pronunciación latinoamericana.
// El motor de voz no trae fonética española; la habitual (espeak-ng) es GPL y pesa más que estas reglas.
const UNIDADES = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ')
const DECENAS = ',,,treinta,cuarenta,cincuenta,sesenta,setenta,ochenta,noventa'.split(',')
const CENTENAS = ',ciento,doscientos,trescientos,cuatrocientos,quinientos,seiscientos,setecientos,ochocientos,novecientos'.split(',')
const apocope = (t) => t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un')

function numero(n) {
  if (n < 30) return UNIDADES[n]
  if (n < 100) return DECENAS[Math.floor(n / 10)] + (n % 10 ? ` y ${UNIDADES[n % 10]}` : '')
  if (n === 100) return 'cien'
  if (n < 1000) return CENTENAS[Math.floor(n / 100)] + (n % 100 ? ` ${numero(n % 100)}` : '')
  const [base, uno, varios] = n < 1e6 ? [1e3, 'mil', 'mil'] : [1e6, 'un millón', 'millones']
  const alto = Math.floor(n / base), resto = n % base
  return (alto === 1 ? uno : `${apocope(numero(alto))} ${varios}`) + (resto ? ` ${numero(resto)}` : '')
}

const ABREVIATURAS = { sr: 'señor', sra: 'señora', srta: 'señorita', dr: 'doctor', dra: 'doctora', ud: 'usted', uds: 'ustedes', etc: 'etcétera', pág: 'página', núm: 'número', vol: 'volumen', cap: 'capítulo' }

/** Cifras, porcentajes y abreviaturas en palabras. */
const enPalabras = (texto) => texto
  .replace(/(?<![\p{L}\d])(sra?|srta|dra?|uds?|etc|pág|núm|vol|cap)\./giu, (_, a) => ABREVIATURAS[a.toLowerCase()])
  .replace(/\d{1,3}(?:([.,\u00a0\u202f ])\d{3})(?:\1\d{3})*(?!\d)/g, (n) => n.replace(/\D/g, ''))
  .replace(/(\d+)[.,](\d+)/g, '$1 punto $2')
  .replace(/\d+/g, (n) => ` ${n.length > 12 ? [...n].map((d) => UNIDADES[d]).join(' ') : numero(Number(n))} `)
  .replace(/%/g, ' por ciento ').replace(/&/g, ' y ').replace(/ +(?=[,.;:!?])/g, '')

const ATONAS = new Set('a al con cuyo de del e el en la las le les lo los me mi mis nos o por que se si su sus te tu tus u y'.split(' '))
const FUERTE = { a: 'a', e: 'e', o: 'o', á: 'a', é: 'e', ó: 'o', í: 'i', ú: 'u' }
const VOCAL = /[aeiouáéíóúü]/
const DIRECTAS = { ç: 's', f: 'f', k: 'k', l: 'l', m: 'm', p: 'p', s: 's', t: 't', w: 'w', z: 's', j: 'x', ñ: 'ɲ' }

/** `previo`: último fonema de la palabra anterior ('' tras una pausa); decide b/β, d/ð y g/ɣ. */
function palabra(p, previo = '') {
  if (p.length > 7 && p.endsWith('mente')) { const raiz = palabra(p.slice(0, -5), previo); return raiz + palabra('mente', raiz.at(-1)) }
  const letras = p.replace(/^h(?=ue)/, '').replace(/^h(?=ie)/, '').replace(/^ps/, 's').replace(/^x/, 's')
  const suena = /^(méxic|mexic|oaxac|texa)/.test(p) ? 'x' : 'ks'
  const f = [] // [fonema, es núcleo de sílaba, lleva tilde]
  const poner = (x, nucleo = false, tilde = false) => f.push([x, nucleo, tilde])
  const ultimo = () => (f.length ? f.at(-1)[0] : previo)
  for (let i = 0; i < letras.length; i++) {
    const c = letras[i], s = letras[i + 1] || '', suave = /[eiéí]/.test(s)
    if (FUERTE[c]) poner(FUERTE[c], true, /[áéíóú]/.test(c))
    else if (/[iuü]/.test(c)) {
      const i_ = c === 'i'
      if (VOCAL.test(s)) poner(i_ ? 'j' : 'w')
      else if (f.at(-1)?.[1]) poner(i_ ? 'ɪ' : 'ʊ')
      else poner(i_ ? 'i' : 'u', true)
    } else if (c === 'y') { if (VOCAL.test(s)) poner('ʝ'); else if (f.at(-1)?.[1]) poner('ɪ'); else poner('i', true) }
    else if (c === 'c') { if (s === 'h') { poner('ʧ'); i++ } else if (!suave) poner('k'); else if (letras[i - 1] !== 's') poner('s') }
    else if (c === 'q') { poner('k'); if (s === 'u') i++ }
    else if (c === 'g' && suave) poner('x')
    else if (c === 'g') { poner(/^[nŋ]?$/.test(ultimo()) ? 'ɡ' : 'ɣ'); if (s === 'u' && /[eiéí]/.test(letras[i + 2] || '')) i++ }
    else if (c === 'b' || c === 'v') poner(/^[mn]?$/.test(ultimo()) ? 'b' : 'β')
    else if (c === 'd') poner(!s || /^[nl]?$/.test(ultimo()) ? 'd' : 'ð')
    else if (c === 'l' && s === 'l') { poner('ʝ'); i++ }
    else if (c === 'r') { if (s === 'r') { poner('r'); i++ } else poner(i === 0 || /[nls]/.test(letras[i - 1]) ? 'r' : 'ɾ') }
    else if (c === 'n') poner(/[gkqc]/.test(s) && !/^(c[eiéíh]|g[eiéí])/.test(letras.slice(i + 1)) ? 'ŋ' : /[bvp]/.test(s) ? 'm' : 'n')
    else if (c === 's' && s === 'h' && (i === 0 || i === letras.length - 2)) { poner('ʃ'); i++ }
    else if (c === 'x') poner(suena)
    else if (DIRECTAS[c]) poner(DIRECTAS[c])
  }
  const nucleos = f.flatMap((x, i) => (x[1] ? [i] : []))
  const conTilde = f.findIndex((x) => x[2])
  const llana = /[aeiouns]$/.test(p) && nucleos.length > 1
  const tonica = conTilde >= 0 ? conTilde : ATONAS.has(p) ? -1 : nucleos.at(llana ? -2 : -1)
  return f.map(([x], i) => (i === tonica ? `ˈ${x}` : x)).join('')
}

const SIGNOS = { '«': '“', '»': '”', '–': '—', '-': ' ' }

function fonemas(texto) {
  let salida = ''
  const limpio = enPalabras(texto).toLowerCase().normalize('NFD').replace(/(?<!n)\u0303|(?<![aeiou])\u0301|(?<!u)\u0308|[\u0300\u0302\u0304-\u0307\u0309-\u0326\u0328-\u036f]/g, '').normalize('NFC')
  for (const [trozo] of limpio.matchAll(/\p{L}+|\s+|[;:,.!?—–…"()“”«»-]/gu)) {
    if (/^\p{L}/u.test(trozo)) salida += palabra(trozo, /[;:,.!?—…"()“”]\s*$/.test(salida) ? '' : salida.trimEnd().at(-1))
    else salida += /^\s/.test(trozo) ? ' ' : SIGNOS[trozo] || trozo
  }
  return salida.replace(/ +/g, ' ').trim()
}

module.exports = { enPalabras, fonemas }
