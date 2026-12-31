// Preferencias pequeñas en localStorage. El prefijo se conserva para no perder la sesión ni los ajustes de versiones anteriores.
const PREF = 'pc.'
export function leerPref(k, def) {
  try { const v = localStorage.getItem(PREF + k); return v === null ? def : JSON.parse(v) } catch { return def }
}
/** Devuelve si se pudo guardar. */
export function guardarPref(k, v) {
  try { localStorage.setItem(PREF + k, JSON.stringify(v)); return true } catch { return false }
}
