import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import archivos from '../windows/archivos.cjs'

const { comprobarLibro, idSeguro, listarCarpeta, seSolapan, nombreSeguro, rutaDentro, sePuedeAbrir } = archivos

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

test('la carpeta compartida lista sus libros y omite las copias de los excluidos', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'br-'))
  const [base, privada] = ['compartida', 'privada'].map((n) => path.join(dir, n))
  mkdirSync(path.join(base, 'sub'), { recursive: true }); mkdirSync(privada)
  writeFileSync(path.join(base, 'Quijote.EPUB'), 'libro uno')
  writeFileSync(path.join(base, 'sub', 'Otro.pdf'), 'libro dos')
  writeFileSync(path.join(base, 'virus.exe'), 'x')
  writeFileSync(path.join(base, 'renombrado.pdf'), 'vetado 01')
  writeFileSync(path.join(privada, 'original.pdf'), 'vetado 01')
  const libros = await listarCarpeta(base, [path.join(privada, 'original.pdf'), path.join(privada, 'no-existe.pdf')])
  assert.deepEqual(libros.map((l) => [l.titulo, l.extension, l.tamano, l.archivo]).sort(), [['Otro', 'pdf', 9, path.join('sub', 'Otro.pdf')], ['Quijote', 'epub', 9, 'Quijote.EPUB']])
  assert.ok(libros.every((l) => /^c-[0-9a-f]{24}$/.test(l.id)))
  assert.deepEqual(await listarCarpeta(path.join(dir, 'nada')), [])
  rmSync(dir, { recursive: true })
})

test('detecta carpetas que se solapan', () => {
  const r = path.resolve('a')
  assert.ok(seSolapan(r, path.join(r, 'b'))); assert.ok(seSolapan(path.join(r, 'b'), r)); assert.ok(seSolapan(r, r)); assert.ok(seSolapan(path.parse(r).root, r))
  assert.ok(!seSolapan(r, `${r}b`))
})
