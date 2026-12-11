const T = {
  es: {
    save: 'Guardar', more: 'Más opciones', photo: 'Descargar foto', link: 'Copiar enlace', export: 'Exportar archivo',
    import: 'Importar archivo', reset: 'Reiniciar escena', figures: 'Figuras', timeOfDay: 'Hora del día',
    night: 'Noche', dawn: 'Amanecer', noon: 'Mediodía', sunset: 'Atardecer', cdToggle: 'Cuenta regresiva',
    cdLabel: 'Faltan para Navidad', rotate: 'Girar', size: 'Tamaño', duplicate: 'Duplicar', remove: 'Quitar',
    hint: 'Arrastra una figura para moverla · arrastra su círculo para girarla · rueda sobre ella o pellizco con dos dedos para cambiar su tamaño · arrastra el fondo para mover la cámara',
    loading: 'Preparando el nacimiento…', saved: 'Escena guardada en este dispositivo', linkCopied: 'Enlace copiado',
    resetAsk: '¿Quitar todas las figuras y volver a empezar?', inScene: 'En escena', stable: 'Establo',
    badFile: 'Ese archivo no es una escena válida', roofOnly: 'El ángel solo va sobre el techo del establo',
    xmas: '¡Feliz Navidad!', d: 'd', lang: 'English', onRoof: 'Techo',
    debug: 'Herramientas de depuración', debugTitle: 'Depuración', grid: 'Cuadrícula del suelo (G)', gridSize: 'Tamaño de celda (m)',
    shareImg: 'Compartir imagen', shareQr: 'Compartir código QR', qrTitle: 'Escanea para abrir esta escena', share: 'Compartir', download: 'Descargar',
    hayW: 'Ancho', hayD: 'Largo', hayH: 'Alto', shareFallback: 'Este navegador no puede compartir: se descargó la imagen',
    group: 'Agrupar', ungroup: 'Desagrupar', groupName: 'Grupo', selection: 'Selección', grouped: 'Figuras agrupadas', ungrouped: 'Grupo deshecho',
    multiHint: 'Toca más figuras para añadirlas y mantén pulsada una de ellas para agruparlas',
    music: 'Música', volume: 'Volumen', hideUi: 'Ocultar interfaz (H)', showUi: 'Mostrar interfaz (H)', maxReached: 'Ya no caben más de estas en la escena', close: 'Cerrar',
    nowPlaying: 'Sonando', nextSong: 'Siguiente villancico',
    matchTz: 'Hora real de una zona', timeZone: 'Zona horaria', tzLocal: 'Mi zona',
  },
  en: {
    save: 'Save', more: 'More options', photo: 'Download photo', link: 'Copy link', export: 'Export file',
    import: 'Import file', reset: 'Reset scene', figures: 'Figures', timeOfDay: 'Time of day',
    night: 'Night', dawn: 'Dawn', noon: 'Noon', sunset: 'Sunset', cdToggle: 'Countdown',
    cdLabel: 'Until Christmas', rotate: 'Rotate', size: 'Size', duplicate: 'Duplicate', remove: 'Remove',
    hint: 'Drag a figure to move it · drag its circle to turn it · wheel over it or two-finger pinch to resize it · drag the background to move the camera',
    loading: 'Setting up the nativity…', saved: 'Scene saved on this device', linkCopied: 'Link copied',
    resetAsk: 'Remove every figure and start over?', inScene: 'In scene', stable: 'Stable',
    badFile: 'That file is not a valid scene', roofOnly: 'The angel only goes on the stable roof',
    xmas: 'Merry Christmas!', d: 'd', lang: 'Español', onRoof: 'Roof',
    debug: 'Debug tools', debugTitle: 'Debug', grid: 'Floor grid (G)', gridSize: 'Cell size (m)',
    shareImg: 'Share image', shareQr: 'Share QR code', qrTitle: 'Scan to open this scene', share: 'Share', download: 'Download',
    hayW: 'Width', hayD: 'Length', hayH: 'Height', shareFallback: 'This browser cannot share: the image was downloaded',
    group: 'Group', ungroup: 'Ungroup', groupName: 'Group', selection: 'Selection', grouped: 'Figures grouped', ungrouped: 'Group split',
    multiHint: 'Tap more figures to add them, then press and hold one of them to group',
    music: 'Music', volume: 'Volume', hideUi: 'Hide interface (H)', showUi: 'Show interface (H)', maxReached: 'The scene cannot hold more of these', close: 'Close',
    nowPlaying: 'Now playing', nextSong: 'Next carol',
    matchTz: 'Match time zone', timeZone: 'Time zone', tzLocal: 'My time zone',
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
