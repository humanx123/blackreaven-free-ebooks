import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { extSegura, nombreArchivo, ordenarLibros, versionMayor } from '../src/util.js'
import { STR, STR_WINDOWS } from '../src/textos.js'

test('compara versiones por números', () => {
  assert.equal(versionMayor('1.10.0', '1.9.2'), true)
  assert.equal(versionMayor('v1.4.0', '1.0.0'), true)
  assert.equal(versionMayor('1.4.0', '1.4.0'), false)
  assert.equal(versionMayor('1.4', '1.4.1'), false)
})

test('nombre de archivo legible y seguro', () => {
  assert.deepEqual(nombreArchivo({ titulo: 'Qué: ¿es/no?', autor: 'Pérez, Ana; Otro', extension: 'EPUB' }), { nombre: 'Qué_ ¿es_no_ - Pérez', extension: 'epub' })
  assert.deepEqual(nombreArchivo({ titulo: '', autor: '', extension: '../x' }), { nombre: 'ebook', extension: 'bin' })
  assert.equal(extSegura('azw3'), 'azw3')
})

test('filtra sin acentos y ordena', () => {
  const l = [{ titulo: 'Cañas y barro', autor: 'Blasco Ibáñez', saved: 1 }, { titulo: 'Ánimo', autor: '', saved: 2 }]
  assert.deepEqual(ordenarLibros(l, { texto: 'ibanez canas' }).map((x) => x.saved), [1])
  assert.deepEqual(ordenarLibros(l).map((x) => x.saved), [2, 1])
  assert.deepEqual(ordenarLibros(l, { orden: 'autor' }).map((x) => x.saved), [1, 2])
})

test('los tres idiomas tienen los mismos textos', () => {
  const claves = Object.keys(STR.en).sort()
  for (const id of ['es', 'zh']) assert.deepEqual(Object.keys(STR[id]).sort(), claves, id)
  for (const id of ['es', 'zh']) assert.deepEqual(Object.keys(STR_WINDOWS[id]), Object.keys(STR_WINDOWS.en), id)
})

test('todo texto de la interfaz existe también fuera de Windows', () => {
  const src = new URL('../src/', import.meta.url)
  for (const f of readdirSync(src, { recursive: true })) {
    if (!/\.jsx?$/.test(f)) continue
    for (const [, clave] of readFileSync(new URL(String(f).replace(/\\/g, '/'), src), 'utf8').matchAll(/\bt\('(\w+)'\)/g)) assert.ok(clave in STR.en, `${f}: ${clave}`)
  }
})
