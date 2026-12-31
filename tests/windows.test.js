import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import archivos from '../windows/archivos.cjs'

const { comprobarLibro, idSeguro, nombreSeguro, rutaDentro, sePuedeAbrir } = archivos

test('la app de Windows lleva la misma versión', () => {
  const version = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')).version
  assert.equal(version('../windows/package.json'), version('../package.json'))
})

test('ids, nombres y rutas no salen de la biblioteca', () => {
  assert.throws(() => idSeguro('../x'), /E_LINK/)
  assert.equal(nombreSeguro('a/b:c. ', 'EPUB'), 'a_b_c.epub')
  assert.equal(nombreSeguro('CON', '../x'), '_CON.bin')
  const base = path.resolve('libros')
  assert.equal(rutaDentro(base, 'id/a.pdf'), path.join(base, 'id', 'a.pdf'))
  for (const mala of ['../a.pdf', '', path.resolve('/otro.pdf'), '../libros2/a.pdf']) assert.throws(() => rutaDentro(base, mala), /E_MISSING/)
})

test('solo se abren libros, no ejecutables', () => {
  assert.equal(sePuedeAbrir('a.EPUB'), true)
  for (const f of ['a.exe', 'a.js', 'a.bin', 'a']) assert.equal(sePuedeAbrir(f), false)
})

test('rechaza páginas de error guardadas como libro', () => {
  const ok = (t, ext, n = 100) => comprobarLibro(Buffer.from(t), n, ext)
  ok('PK\x03\x04', 'epub'); ok('%PDF-1.7', 'pdf'); ok('<html>', 'html')
  for (const [t, ext, n] of [['<!DOCTYPE html>', 'mobi'], ['\ufeff<html>', 'fb2'], ['hola', 'epub'], ['hola', 'pdf'], ['PK', 'epub', 10]]) assert.throws(() => ok(t, ext, n), /E_NOT_BOOK/)
})
