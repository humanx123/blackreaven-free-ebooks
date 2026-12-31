// Subrayados, notas y marcadores del lector. Cada uno: { id, tipo: 'sub' | 'marca', cap, lugar, texto, nota, desde: [frase, letra], hasta: [frase, letra] }.

const antes = (a, b) => a[0] - b[0] || a[1] - b[1]
export const ordenar = (notas) => [...notas].sort((a, b) => a.cap - b.cap || antes(a.desde, b.desde))

/** Parte una frase en trozos [texto, id del subrayado que lo cubre]. */
export function tramos(texto, frase, notas) {
  const suyos = notas.filter((n) => n.tipo === 'sub' && n.desde[0] <= frase && n.hasta[0] >= frase)
    .map((n) => [n.desde[0] < frase ? 0 : n.desde[1], n.hasta[0] > frase ? texto.length : n.hasta[1], n.id])
  const cortes = [...new Set([0, texto.length, ...suyos.flatMap(([a, b]) => [a, b])])].sort((a, b) => a - b)
  return cortes.slice(1).map((fin, i) => [texto.slice(cortes[i], fin), suyos.findLast(([a, b]) => a <= cortes[i] && b >= fin)?.[2]])
}

/** Selección del navegador → { desde, hasta, texto }, o null si no hay texto del libro. */
export function seleccion(raiz) {
  const s = getSelection()
  if (!raiz || !s.rangeCount || s.isCollapsed) return null
  const r = s.getRangeAt(0)
  const partes = []
  for (const el of raiz.querySelectorAll('[data-frase]')) {
    if (!r.intersectsNode(el)) continue
    const hasta = (nodo, letra) => { const x = document.createRange(); x.selectNodeContents(el); x.setEnd(nodo, letra); return x.toString().length }
    const a = el.contains(r.startContainer) ? hasta(r.startContainer, r.startOffset) : 0
    const b = el.contains(r.endContainer) ? hasta(r.endContainer, r.endOffset) : el.textContent.length
    if (el.textContent.slice(a, b).trim()) partes.push([+el.dataset.frase, a, b, el.textContent.slice(a, b)])
  }
  if (!partes.length) return null
  const [primera, ultima] = [partes[0], partes.at(-1)]
  return { desde: [primera[0], primera[1]], hasta: [ultima[0], ultima[2]], texto: partes.map((p) => p[3]).join(' ').trim() }
}

/** Bloc de notas en texto plano, agrupado por capítulo o página. */
export function enTexto({ titulo, autor }, notas, t) {
  const lineas = [titulo, autor, `${t('notebook')} · Blackreaven`].filter(Boolean)
  let lugar
  for (const n of ordenar(notas)) {
    if (n.lugar !== lugar) lineas.push('', `== ${lugar = n.lugar} ==`)
    lineas.push('', n.tipo === 'marca' ? `[${t('bookmark')}] ${n.texto}` : `«${n.texto}»`)
    if (n.nota.trim()) lineas.push(`${t('note')}: ${n.nota.trim()}`)
  }
  return `${lineas.join('\n')}\n`.replace(/\r?\n/g, '\r\n')
}
