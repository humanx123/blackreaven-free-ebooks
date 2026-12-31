import test from 'node:test'
import assert from 'node:assert/strict'
import { enTexto, tramos } from '../src/notas.js'

const sub = (id, desde, hasta, mas) => ({ id, tipo: 'sub', cap: 0, lugar: 'Uno', texto: id, nota: '', desde, hasta, ...mas })

test('reparte los subrayados en una frase, también si se solapan o cruzan frases', () => {
  assert.deepEqual(tramos('Hola mundo', 3, []), [['Hola mundo', undefined]])
  assert.deepEqual(tramos('Hola mundo', 3, [sub('a', [3, 5], [4, 2])]), [['Hola ', undefined], ['mundo', 'a']])
  assert.deepEqual(tramos('Hola mundo', 4, [sub('a', [3, 5], [4, 2])]), [['Ho', 'a'], ['la mundo', undefined]])
  assert.deepEqual(tramos('abcdef', 0, [sub('a', [0, 0], [0, 4]), sub('b', [0, 2], [0, 6])]), [['ab', 'a'], ['cd', 'b'], ['ef', 'b']])
  assert.deepEqual(tramos('abc', 0, [sub('m', [0, 0], [0, 0], { tipo: 'marca' })]), [['abc', undefined]])
})

test('el bloc de notas sale en orden de lectura y agrupado', () => {
  const notas = [sub('tarde', [9, 0], [9, 3], { cap: 1, lugar: 'Dos', nota: ' mi nota\n' }), sub('pronto', [2, 0], [2, 3]), sub('marca', [5, 0], [5, 0], { tipo: 'marca' })]
  assert.equal(enTexto({ titulo: 'Libro', autor: 'Ana' }, notas, (k) => k), ['Libro', 'Ana', 'notebook · Blackreaven', '', '== Uno ==', '', '«pronto»', '', '[bookmark] marca', '', '== Dos ==', '', '«tarde»', 'note: mi nota', ''].join('\r\n'))
})
