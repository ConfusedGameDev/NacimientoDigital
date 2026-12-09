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
- Música: botón ♪ de la barra superior. Es un arreglo lo-fi synthwave de «Noche de paz» (Gruber, 1818, dominio público) generado en el navegador con Web Audio (`src/music.js`), sin archivos de audio. Para cambiar de villancico basta editar `VERSE` y `CHORDS`.
- Figuras: arrastrar para mover; arrastrar el círculo de selección para girar; rueda del ratón sobre la figura (o mientras se sujeta) o pellizco con dos dedos para cambiar el tamaño.
- Grupos: varias figuras se mueven, giran y cambian de tamaño juntas. En PC, Ctrl+clic para seleccionar varias y clic derecho (o Ctrl+G / Ctrl+Mayús+G) para agrupar o desagrupar. En móvil, mantén pulsada una figura para empezar a elegir, toca las demás y mantén pulsada una de ellas para agrupar; mantén pulsado un grupo para desagruparlo. Los botones también están en el panel de la selección.
- Control de volumen en el panel de la hora; botón ◐ (o tecla H) para ocultar y mostrar la interfaz.
- Compartir (menú ⋯): «Compartir imagen» abre el menú de compartir del sistema con una foto de la escena (o la descarga si el navegador no lo permite). «Compartir código QR» muestra un QR que abre la escena; usa un enlace compacto (`#q=`, ver `src/qrlink.js`) y corrección de errores baja para que el código sea lo más pequeño posible.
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

El ángel es por ahora un modelo provisional hecho con primitivas (`src/angel.js`), porque todavía no hay un
FBX del ángel en `Models/`. Para usar uno real: conviértelo a `public/models/angel.glb` y quita `procedural: true`
de su entrada en el catálogo.
