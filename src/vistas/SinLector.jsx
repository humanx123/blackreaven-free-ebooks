import React from 'react'
import { ExternalLink } from 'lucide-react'
import { READIFY_CODE, READIFY_PLAY_URL } from '../enlaces.js'

/** Ayuda cuando ninguna app instalada puede abrir el formato. */
export default function SinLector({ t, abrirEnlace, ir }) {
  return <div className="sin-lector">
    <p>{t('noReader')}</p>
    <p>{t('inviteCode')}: <code>{READIFY_CODE}</code></p>
    <button className="boton" onClick={() => abrirEnlace(READIFY_PLAY_URL)}><ExternalLink size={16} />{t('readifyPlay')}</button>
    <button className="boton suave" onClick={() => ir('ajustes')}>{t('readifySettings')}</button>
  </div>
}
