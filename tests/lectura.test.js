import test from 'node:test'
import assert from 'node:assert/strict'
import { frasesDe, hojaDe, parrafosPdf, seLee } from '../src/lectura.js'
import voz from '../windows/voz.cjs'

const el = (localName, ...hijos) => ({ nodeType: 1, localName, getAttribute: (k) => (k === 'src' ? hijos[0] : null), childNodes: hijos.map((h) => (typeof h === 'string' ? { nodeType: 3, data: h } : h)) })

test('parte en frases sin cortar abreviaturas ni perder texto', () => {
  assert.deepEqual(frasesDe('El Dr. García llegó. ¿Quién es? J. R. Pérez.'), ['El Dr. García llegó.', '¿Quién es?', 'J. R. Pérez.'])
  assert.deepEqual(frasesDe('Hola. Adiós.', 'idioma no válido'), ['Hola.', 'Adiós.'])
  for (const larga of ['palabra '.repeat(200).trim(), 'x'.repeat(1000)]) {
    const f = frasesDe(larga)
    assert.ok(f.every((x) => x.length <= 320))
    assert.equal(f.join('').replace(/\s/g, ''), larga.replace(/\s/g, ''))
  }
})

test('extrae bloques, imágenes incrustadas y anclas del índice; ignora scripts e imágenes remotas', () => {
  const dos = el('h2', 'Dos')
  const h = hojaDe(el('body', el('h1', 'Uno'), el('div', 'Suelto. ', el('p', 'A ', el('i', 'b'), '.\n Fin.')), el('script', 'malo()'), el('img', 'blob:1'), el('img', 'https://x/y.png'), dos, el('p', 'C.')), 'es', new Map([[dos, [7]]]))
  assert.deepEqual(h.frases, ['Uno', 'Suelto.', 'A b.', 'Fin.', 'Dos', 'C.'])
  assert.deepEqual(h.bloques.map((b) => b.tipo), ['h', 'p', 'p', 'img', 'h', 'p'])
  assert.equal(h.marcas[7], 4)
})

test('une renglones de PDF en párrafos', () => {
  const r = (str, y, x = 50) => ({ str, hasEOL: true, height: 10, transform: [10, 0, 0, 10, x, y] })
  assert.deepEqual(parrafosPdf([r('Una pala-', 700), r('bra partida', 688), r('sigue.', 676), r('Con sangría.', 664, 65), r('Aparte.', 620), r('12', 40)]), ['Una palabra partida sigue.', 'Con sangría.', 'Aparte.'])
})

test('solo ofrece leer formatos compatibles', () => {
  assert.equal(seLee({ extension: 'epub' }), true)
  assert.equal(seLee({ extension: 'djvu' }), false)
})

test('la conexión de voces no admite opciones de ssh', () => {
  assert.deepEqual(voz.revisarServidor({ host: 'yo@10.0.0.1', port: '4444' }), { host: 'yo@10.0.0.1', puerto: 4444, llave: '' })
  for (const mala of [{}, { host: '-oProxyCommand=x@y' }, { host: 'a@-b' }, { host: 'a@b c' }, { host: 'a@b', port: 70000 }]) assert.throws(() => voz.revisarServidor(mala), /E_VOICE_CFG/)
})
