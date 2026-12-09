const T = {
  es: {
    save: 'Guardar', more: 'Más opciones', photo: 'Descargar foto', link: 'Copiar enlace', export: 'Exportar archivo',
    import: 'Importar archivo', reset: 'Reiniciar escena', figures: 'Figuras', timeOfDay: 'Hora del día',
    night: 'Noche', dawn: 'Amanecer', noon: 'Mediodía', sunset: 'Atardecer', cdToggle: 'Cuenta regresiva',
    cdLabel: 'Faltan para Navidad', rotate: 'Girar', size: 'Tamaño', duplicate: 'Duplicar', remove: 'Quitar',
    hint: 'Arrastra para girar · clic derecho, dos dedos o WASD para mover la cámara · rueda o pellizco para acercar · toca una figura para moverla',
    loading: 'Preparando el nacimiento…', saved: 'Escena guardada en este dispositivo', linkCopied: 'Enlace copiado',
    resetAsk: '¿Quitar todas las figuras y volver a empezar?', inScene: 'En escena', stable: 'Establo',
    badFile: 'Ese archivo no es una escena válida', roofOnly: 'El ángel solo va sobre el techo del establo',
    xmas: '¡Feliz Navidad!', d: 'd', lang: 'English', onRoof: 'Techo',
    debug: 'Herramientas de depuración', debugTitle: 'Depuración', grid: 'Cuadrícula del suelo (G)', gridSize: 'Tamaño de celda (m)',
    music: 'Música', maxReached: 'Ya no caben más de estas en la escena', close: 'Cerrar',
  },
  en: {
    save: 'Save', more: 'More options', photo: 'Download photo', link: 'Copy link', export: 'Export file',
    import: 'Import file', reset: 'Reset scene', figures: 'Figures', timeOfDay: 'Time of day',
    night: 'Night', dawn: 'Dawn', noon: 'Noon', sunset: 'Sunset', cdToggle: 'Countdown',
    cdLabel: 'Until Christmas', rotate: 'Rotate', size: 'Size', duplicate: 'Duplicate', remove: 'Remove',
    hint: 'Drag to orbit · right-drag, two fingers or WASD to move the camera · wheel or pinch to zoom · tap a figure to move it',
    loading: 'Setting up the nativity…', saved: 'Scene saved on this device', linkCopied: 'Link copied',
    resetAsk: 'Remove every figure and start over?', inScene: 'In scene', stable: 'Stable',
    badFile: 'That file is not a valid scene', roofOnly: 'The angel only goes on the stable roof',
    xmas: 'Merry Christmas!', d: 'd', lang: 'Español', onRoof: 'Roof',
    debug: 'Debug tools', debugTitle: 'Debug', grid: 'Floor grid (G)', gridSize: 'Cell size (m)',
    music: 'Music', maxReached: 'The scene cannot hold more of these', close: 'Close',
  },
};
let lang = localStorage.getItem('nd-lang') || ((navigator.language || 'es').startsWith('en') ? 'en' : 'es');
export const getLang = () => lang;
export const t = (k) => T[lang][k] ?? k;
export function setLang(l) { lang = l; localStorage.setItem('nd-lang', l); applyI18n(); }
export function applyI18n() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', el.title); });
}
