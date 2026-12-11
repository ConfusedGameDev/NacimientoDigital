# Nacimiento Digital

Arma tu propio nacimiento en 3D en el navegador. Three.js + Vite, listo para Vercel.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
```

## Qué hace

- Paleta de figuras. María, José, el Niño Jesús, los tres Reyes Magos y el ángel solo pueden estar una vez; el resto se puede repetir.
- El ángel solo se coloca sobre el techo del establo y se desliza por él.
- El establo viene puesto; se puede mover, girar y escalar (primero tócalo para seleccionarlo). Las figuras que están dentro se mueven con él.
- Pasto animado por el viento, cielo de 0 a 24 h (noche estrellada, amanecer, mediodía, atardecer).
- Cuenta regresiva a Navidad sobre el establo (se puede ocultar).
- Guardado en el dispositivo (localStorage), exportar/importar `.json`, enlace para compartir y foto.
- Cámara: arrastrar para orbitar, rueda o pellizco para acercar; clic derecho, Shift+arrastrar, dos dedos o WASD/flechas para moverla.
- Bloques de paja que se apilan y sobre los que se pueden subir figuras. Se crean de 1×1×1 y su ancho, largo y alto (de 1 a 6 celdas cada uno) se ajustan con deslizadores en el panel de la figura seleccionada.
- Antorchas que iluminan de verdad (hasta 6 por escena, 4 en móvil): tenues de día, intensas de noche. Modelo hecho en código (`src/torch.js`).
- Música: botón de la nota en la barra superior. Una lista sin fin de villancicos de dominio público (Noche de paz, Jingle Bells, Deck the Halls, We Wish You a Merry Christmas, Good King Wenceslas y Ángeles cantando están), en orden aleatorio, con arreglo navideño: celesta, flauta, piano eléctrico, metales suaves, cuerdas, glockenspiel y cascabeles. Todo se sintetiza en el navegador con Web Audio (`src/music.js`), sin archivos de audio. El panel de la hora muestra qué suena y un botón para pasar al siguiente. Para añadir un villancico basta escribir sus compases en `SONGS`.
- Figuras: arrastrar para mover; arrastrar el círculo de selección para girar; rueda del ratón sobre la figura (o mientras se sujeta) o pellizco con dos dedos para cambiar el tamaño.
- Grupos: varias figuras se mueven, giran y cambian de tamaño juntas. En PC, Ctrl+clic para seleccionar varias y clic derecho (o Ctrl+G / Ctrl+Mayús+G) para agrupar o desagrupar. En móvil, mantén pulsada una figura para empezar a elegir, toca las demás y mantén pulsada una de ellas para agrupar; mantén pulsado un grupo para desagruparlo. Los botones también están en el panel de la selección.
- Control de volumen en el panel de la hora; botón del ojo (o tecla H) para ocultar y mostrar la interfaz.
- Compartir (menú ⋯): «Compartir imagen» abre el menú de compartir del sistema con una foto de la escena (o la descarga si el navegador no lo permite). «Compartir código QR» muestra un QR que abre la escena; usa un enlace compacto (`#q=`, ver `src/qrlink.js`) y corrección de errores baja para que el código sea lo más pequeño posible.
- Modo transmisión para OBS (fuente de navegador, 1920×1080, «Controlar audio mediante OBS»): añade `?stream` a la URL, antes del `#` si es un enlace de escena. Oculta la interfaz, arranca los villancicos solo, sigue una zona horaria y gira la cámara despacio, con un rótulo inferior con el título y el villancico. Opciones: `tz=Europe/Madrid` (por defecto la zona del equipo), `lang=es|en`, `orbit=0` para dejar la cámara quieta o una velocidad (por defecto 0.25, una vuelta cada ~4 min) y `vol=0..1`.
- Herramientas de depuración (menú ⋯): cuadrícula del suelo con celda ajustable, 1 × 1 m por defecto; la tecla G la muestra u oculta. No se guarda en la escena ni sale en la foto.

## Modelos

`Models/` guarda los FBX y texturas originales (Git LFS, ~1.5 GB). La app usa las versiones optimizadas de
`public/models/*.glb` (~40 mil triángulos, texturas WebP), generadas con:

```
# en una carpeta con: npm i three sharp meshoptimizer @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions
OUT=public/models node tools/convert.mjs <nombre> [triángulos] [tamaño de textura]
node tools/thumbs.cjs   # miniaturas de la paleta, con `npm run dev` corriendo
```

Para añadir una figura: conviértela, agrégala en `src/catalog.js` y genera su miniatura.
