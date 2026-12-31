import test from 'node:test'
import assert from 'node:assert/strict'
import { responder, resultadosLimpios, sePuedeCompartir } from '../src/p2p.js'

test('de lo que responde un desconocido solo queda lo que entendemos', () => {
  const bueno = { rid: 'a', titulo: 'Libro', autor: 'Ana', extension: 'epub', idioma: 'Spanish', anio: '1999', editorial: 'Ed', bytes: 10 }
  assert.deepEqual(resultadosLimpios([
    { ...bueno, id: 'pg-1', url: 'file:///C:/' }, null, 7, { ...bueno, extension: 'exe' }, { ...bueno, extension: 'html' }, { ...bueno, bytes: 1e12 }, { ...bueno, bytes: -1 }, { ...bueno, titulo: {} },
  ]), [bueno])
  assert.equal(resultadosLimpios(Array(500).fill(bueno)).length, 30)
  for (const malo of [null, 'x', { 0: bueno }]) assert.deepEqual(resultadosLimpios(malo), [])
})

test('los filtros de quien busca se aplican a mis libros', () => {
  const fichas = [
    { id: '1', titulo: 'Quijote', autor: 'Cervantes', extension: 'epub', tamano: 1, idioma: 'Spanish', anio: '1605' },
    { id: '2', titulo: 'Vida de Cervantes', autor: 'Navarrete', extension: 'pdf', tamano: 1, idioma: 'spa' },
    { id: '3', titulo: 'Cervantes in English', autor: '', extension: 'txt', tamano: 1, idioma: 'English' },
    { id: '4', titulo: 'Cervantes importado', autor: '', extension: 'pdf', tamano: 1 },
  ]
  const ids = (c) => responder(fichas, { q: 'cervantes', modo: 'todo', extension: '', idioma: '', anio: '', ...c }).map((l) => l.rid).sort().join('')
  assert.equal(ids({}), '1234')
  assert.equal(ids({ modo: 'autor' }), '1')
  assert.equal(ids({ modo: 'titulo' }), '234')
  assert.equal(ids({ extension: 'pdf' }), '24')
  assert.equal(ids({ idioma: 'es' }), '12')
  assert.equal(ids({ anio: '1605' }), '1')
  for (const malo of [null, 7, { q: {} }, { q: 'c' }]) assert.deepEqual(responder(fichas, malo), [])
})

test('a la red no sale lo bajado de LibGen o Z-Library', () => {
  const ficha = { extension: 'epub', tamano: 10 }
  for (const origen of ['gutenberg', 'openlibrary', 'import', 'blackreaven']) assert.ok(sePuedeCompartir({ ...ficha, origen }))
  for (const origen of ['libgen', 'zlib']) assert.ok(!sePuedeCompartir({ ...ficha, origen }))
  assert.ok(!sePuedeCompartir({ ...ficha, origen: 'import', extension: 'html' }))
})
