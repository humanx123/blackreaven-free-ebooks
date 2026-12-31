import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import fonetica from '../windows/fonetica.cjs'
import kokoro from '../windows/kokoro.cjs'
import voz from '../windows/voz.cjs'

const { enPalabras, fonemas } = fonetica
const limpio = (s) => enPalabras(s).replace(/\s+/g, ' ').trim()

test('dice en palabras cifras y abreviaturas', () => {
  assert.equal(limpio('1605'), 'mil seiscientos cinco')
  assert.equal(limpio('1.250.021 y 100 %'), 'un millón doscientos cincuenta mil veintiuno y cien por ciento')
  assert.equal(limpio('3,14'), 'tres punto catorce')
  assert.equal(limpio('21000, 0'), 'veintiún mil, cero')
  assert.equal(limpio('El Dr. Gil, pág. 7'), 'El doctor Gil, página siete')
})

test('pronuncia español latinoamericano', () => {
  for (const [texto, afi] of [
    ['¿Qué gigantes?', 'kˈe xiɣˈantes?'], ['guerra, agua, cigüeña', 'ɡˈera, ˈaɣwa, siɣwˈeɲa'], ['llovió ayer', 'ʝoβjˈo aʝˈeɾ'], ['México', 'mˈexiko'],
    ['rápidamente', 'rˈapiðamˈente'], ['Enrique honra', 'enrˈike ˈonra'], ['un vaso, desde', 'ˈun bˈaso, dˈesðe'], ['zapato cielo', 'sapˈato sjˈelo'],
  ]) assert.equal(fonemas(texto), afi)
  assert.equal(fonemas('漢字 ***'), '')
})

test('el WAV lleva la cabecera y recorta los picos', () => {
  const b = kokoro.wav(Float32Array.of(0, 2, -2), 24000)
  assert.equal(b.length, 50)
  assert.equal(b.readUInt32LE(24), 24000)
  assert.deepEqual([b.readInt16LE(44), b.readInt16LE(46), b.readInt16LE(48)], [0, 32767, -32767])
})

test('una descarga alterada no se instala ni deja restos', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'kokoro-'))
  const k = kokoro({ carpeta: () => dir, descargar: (_d, parcial) => writeFile(parcial, 'otra cosa') })
  await assert.rejects(k.instalar(), /E_KOKORO_FILE/)
  assert.deepEqual(await readdir(dir), [])
  assert.deepEqual(await k.voces(), [])
  await assert.rejects(k.hablar({ voz: 'ef_dora', texto: 'Hola' }), /E_KOKORO_MISSING/)
  await rm(dir, { recursive: true })
})

test('la configuración de la VM se valida, se guarda y se olvida', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'voz-'))
  const llave = path.join(dir, 'id')
  await writeFile(llave, '-----BEGIN OPENSSH PRIVATE KEY-----\n')
  await writeFile(`${llave}.pub`, 'ssh-ed25519 AAAA')
  voz.guardarEn(path.join(dir, 'voz.json'))
  const { configuracion, guardar, olvidar, voces } = voz.metodos
  assert.equal(await configuracion(), null)
  assert.deepEqual(await voces(), [])
  for (const key of [`${llave}.pub`, 'ssh-ed25519 AAAA', path.join(dir, 'nada')]) await assert.rejects(guardar({ host: 'a@b', port: 22, key }), /E_VOICE_KEYFILE/)
  await assert.rejects(guardar({ host: '-oProxyCommand=x@y', port: 22 }), /E_VOICE_CFG/)
  await guardar({ host: ' yo@10.0.0.1 ', port: '4444', key: `"${llave}"` })
  assert.deepEqual(await configuracion(), { host: 'yo@10.0.0.1', port: 4444, key: llave })
  await olvidar()
  assert.equal(await configuracion(), null)
  await rm(dir, { recursive: true })
})
