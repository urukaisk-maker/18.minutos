<p align="center">
  <img src="https://raw.githubusercontent.com/urukaisk-maker/18.minutos/master/public/img/hero.jpg" alt="Macro de un dedo sobre la cámara de un móvil: la luz roja del pulso y una onda verde recorren la oscuridad" width="340" />
</p>

<h1 align="center">18.minutos · 03 — Híbridos bio-digitales</h1>

<p align="center">
  Tres prototipos bio-digitales que funcionan de verdad en el navegador.<br />
  Por <a href="https://urukais.com">Urukais Klick</a> — Manuel Casimiro Carrasco, desarrollador web en Reus.
</p>

<p align="center">
  <a href="https://18minutos.urukais.com"><b>18minutos.urukais.com</b></a> ·
  código <b>MIT</b> · textos e imágenes <b>CC BY-NC-SA 4.0</b>
</p>

<p align="center">
  <a href="https://github.com/urukaisk-maker/18.minutos/actions/workflows/ci.yml">
    <img src="https://github.com/urukaisk-maker/18.minutos/actions/workflows/ci.yml/badge.svg" alt="Estado del CI: tipos, tests y build" />
  </a>
</p>

---

Sin backend, sin cuentas, sin cookies y sin telemetría: la cámara, el micrófono y los datos del jardín se quedan en
la pestaña. Las tres demos son procesado de señal real, no maquetas.

Sobre esta página corre una **sesión de 18 minutos**: el cronómetro de la barra superior arranca cuando pulsas
**Empezar**, marca los hitos de 4′, 12′ y 18′, y termina con un resumen de lo medido en *esa* sesión. Las demos
funcionan igual sin sesión; solo el botón Empezar abre el reloj. Cada demo guarda sus últimas
diez lecturas en `localStorage`, con un botón para borrarlas; nada viaja a un servidor.

| Sección | Qué hace en esta página | Qué falta para el mundo físico |
| --- | --- | --- |
| **3.1 Pulso** | Lee PPG desde la cámara: rejilla a 30 Hz, cociente R/(R+G+B), pasa-banda, FFT, calidad de señal (SQI), BPM, HRV (RMSSD) → índice de activación, respiración por RSA y perfusión AC/DC, con onda cruda y filtrada en directo. Incluye señal sintética para probar sin cámara. | Nada: ya mide. La precisión depende de tapar la cámara y de la luz. |
| **3.2 Voz** | Graba 30–45 s, estima tono fundamental con YIN, brillo espectral, rango p10–p90, cadencia y una huella de tono; exporta el perfil estadístico en JSON. | El clon real: 20–30 min de audio limpio + fine-tune (XTTS v2 / Piper) en una GPU local. El navegador solo compara prosodia con su propio TTS. |
| **3.3 Jardín** | Simulador de hidroponía (pH, EC, temperatura, humedad, luz, depósito), asesor de reglas local, registro, diario visual de crecimiento con exportación a CSV. | ESP32 + sonda de pH + sensor de EC publicando por MQTT; el mismo diario, con datos reales. |

## Imágenes del capítulo

Las imágenes se generaron con IA a partir de prompts propios para este proyecto (están documentados en
[`docs/prompts.md`](docs/prompts.md)) y se publican bajo CC BY-NC-SA 4.0. Son la identidad visual del capítulo, no
capturas de la interfaz.

### 3.1 · Pulso — fotopletismografía de cámara

![Macro de un dedo iluminado en rojo sobre la lente de una cámara, con una onda de pulso flotando en la oscuridad](public/img/cover-pulso.jpg)

### 3.2 · Voz — huella de tono, 70–350 Hz

![Cintas azules y violetas de una huella de voz suspendidas en un vacío casi negro](public/img/cover-voz.jpg)

### 3.3 · Jardín — raíces en solución nutritiva

![Lechuga joven con las raíces suspendidas en agua, iluminada por luz verde lima desde el canal](public/img/cover-jardin.jpg)

### Imagen social

`public/og.png` (1200×630) se compone sobre arte generado y se usa en Open Graph y Twitter Card.

![Híbridos bio-digitales: perfil humano hecho de luz y circuitos, con el título del capítulo](public/og.png)

## Arrancar

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # dist/  (index.html + privacidad.html)
npm test        # 92 comprobaciones: DSP (node:test) + cronómetro, capítulo, worker, tarjetas, voz, anexos, copy, tipografías y layout (Vitest + jsdom)
npm run test:dsp  # solo la cadena de señal
npm run test:ui   # solo el comportamiento del cronómetro y el montaje
```

La cámara y el micrófono requieren `https://` o `localhost`. En una vista previa embebida puede hacer falta abrir
la página en una pestaña nueva para conceder permisos.

## Integración continua

`.github/workflows/ci.yml` corre en cada push a `master` y en cada pull request contra `master`: `npm ci`,
`tsc --noEmit`, `npm test` (92 comprobaciones) y `npm run build`. Sin secretos, con `permissions: contents: read`,
`concurrency` para cancelar el run anterior y `timeout-minutes: 10`.

- **Node 22**, no 20: `npm run test:dsp` usa `node --experimental-strip-types`, disponible desde Node 22.6. La versión
  está en `.nvmrc` para que CI y tu portátil coincidan.
- `npm ci` en vez de `npm install`: instala el lock exacto y falla si `package.json` y `package-lock.json` se
  desincronizan.
- El workflow **no despliega**: de eso se encarga Vercel. Dos caminos de deploy se pelearían.
- El CI **no valida Vercel**: puede estar verde y producción seguir sirviendo un build viejo. Para eso está
  [`docs/verificacion-manual.md`](docs/verificacion-manual.md).
- Los tests protegen los dos *ratchets* (`copy.test.ts`, `fonts.test.ts`) y la cadena de señal; si quieres que un PR
  con tests rojos no se pueda mergear, marca el check `tipos · tests · build` como *required* en
  *Settings → Branches*.

## Identidad, dominio y marca

- Autoría: **Urukais Klick**, Manuel Casimiro Carrasco, Reus (Tarragona).
- Dominio canónico: **https://18minutos.urukais.com** en `canonical`, `og:url`, `og:image`, `twitter:image`,
  `robots.txt` y `sitemap.xml`.
- `src/site.ts` concentra nombre, ciudad, enlaces, año y claves de almacenamiento.
- `index.html` incluye JSON-LD (`Person`, `ProfessionalService`, `WebPage`), Open Graph y Twitter Card.

### Configurar el dominio

1. En Vercel, proyecto → *Settings → Domains*: añadir `18minutos.urukais.com`.
2. En OVH, zona DNS de `urukais.com`: `CNAME 18minutos → cname.vercel-dns.com`.
3. El certificado lo emite Vercel al detectar el CNAME. Canonical y OG ya apuntan ahí.

Nota: este repo **no** lleva archivo `CNAME` (eso es de GitHub Pages); en Vercel el dominio se configura en el
proyecto.

## Análisis en Web Worker

El análisis del pulso vive en `src/pulso/analysis.ts` (`runAnalysis`), una sola implementación que usan el hilo
principal y `src/pulso/ppg.worker.ts`. El cliente (`src/pulso/ppgClient.ts`):

- Envía tiempos y valores como `Float32Array` **transferibles** (`postMessage(..., [times.buffer, values.buffer])`),
  sin copias.
- Mantiene **una sola petición en vuelo**: si el worker va lento, descarta ventanas en lugar de acumular cola.
- Cae al hilo principal si no hay `Worker` o si el worker falla al arrancar. Misma firma, mismo resultado.
- Manda `stop` al worker al detener la demo para no gastar CPU con la cámara apagada.

El test de paridad compara la salida del worker y la síncrona con `toEqual` (no «similar») para señal en calma y en
actividad; el worker va en su propio chunk (`ppg.worker-*.js`, ~5,5 kB) y el hilo principal no dibuja en
`OffscreenCanvas`: el canvas sigue donde estaba, a propósito.

## «Voz lee el Jardín»

El diario del Jardín tiene un botón que lee las últimas 4 entradas con la **voz aproximada del navegador**, ajustada
al último perfil de 3.2 Voz (`18m.voz.v1`): `rate = cadencia/140` y `pitch` mapeando 70–350 Hz a 0,5–2, ambos
recortados a rango. No es un clon: el texto del `title` lo dice.

- `speechSynthesis.cancel()` antes de `speak()`: dos pulsaciones no se encolan.
- `voiceschanged`: Chrome devuelve `getVoices() === []` la primera vez; sin voces el botón no se renderiza.
- Voz preferente en español (`lang.startsWith('es')`), si no la del sistema.
- Deshabilitado con motivo si no hay perfil («Graba tu voz primero en 3.2 Voz») o si el diario está vacío.
- Se cancela al desmontar el jardín: no sigue hablando si te vas.
- `entry.onend`/`onerror` devuelven el botón a «Leer con mi voz».

## Aviso de «medición sin sesión»

Como la sesión solo se abre con el botón Empezar (decisión consciente), cada demo muestra un aviso contextual
cuando hay una medición en marcha y no hay sesión (en el Jardín, cuando el diario ya tiene entradas; no al cargar): «Esta medición no está en ninguna sesión», con **Empezar
sesión** y una × para descartarlo. No arranca nada por su cuenta; solo informa. El descarte vive en memoria
(`src/session/hint.ts`): se respeta mientras navegas y reaparece al recargar.

## Tarjetas PNG

Cada demo puede generar una tarjeta de 1200×630 (`src/share/card.ts`) con lo que acabas de medir: la onda y el BPM en
pulso, el histograma de tono en voz, el día y las barras de salud/crecimiento en jardín. Es un canvas local con
`toBlob` y un enlace `download`, más `navigator.share` si el navegador acepta archivos. Nada se sube.

- Tipografías: `document.fonts.load()` antes de dibujar; si fallan, se usa la del sistema.
- La previsualización en el modal lleva un `alt` descriptivo con las cifras («Tarjeta de tu pulso: 68 ppm, calidad
  86%, 42 ms de HRV…»).
- Nombre de archivo: `18minutos-<demo>-AAAAMMDD-HHmm.png`.
- La tarjeta es estática: no se anima nada antes de capturarla, así que `prefers-reduced-motion` no cambia el
  resultado.

## La sesión de 18 minutos

`src/session/store.ts` guarda el estado en `18m.session.v1` y `SessionTimer.tsx` lo pinta en la barra superior.

- **Un único arranque: el botón Empezar.** Ni los ticks del jardín, ni encender la cámara, ni medir el pulso abren la
  sesión por su cuenta. Mientras no la abras, las demos funcionan pero no suman; al abrirla, cuentan las mediciones,
  los perfiles y los días que ocurran a partir de ese momento. (Antes el jardín, que simula solo al cargar, podía
  arrancar la sesión sin que nadie tocara nada; ya no.)
- **Tiempo activo, no tiempo de reloj.** Un latido por segundo suma milésimas solo si la pestaña está visible y hay
  **actividad real**: gestos recientes *o* una demo en marcha (cámara encendida, grabación o jardín corriendo). Mirar
  la onda sin tocar nada cuenta. Sin nada de eso durante 5 minutos el reloj se detiene y la etiqueta pasa a
  «pausada»; cualquier scroll, clic o tecla lo reanuda. Una pestaña abierta toda la noche no regala minutos.
- **No hay pausa manual**, a propósito: un único estado de pausa (por inactividad) evita confundir dos motivos
  distintos con el mismo texto. El anuncio de lector de pantalla lo dice completo: «Sesión en pausa por inactividad».
- **Caducidad a las 12 h.** Al cargar, o durante el propio latido, una sesión con más de 12 horas sin actividad se
  reinicia. El lunes no heredas los 12 minutos del viernes, y el cronómetro avisa: «Tu sesión anterior se cerró por
  inactividad» con un botón para descartar el aviso.
- **Resumen exportable.** El modal descarga un `.txt` con fecha, tiempo activo, contadores e hitos alcanzados. Se
  genera con un `Blob` en el navegador: sin servidor, sin cuenta.
- **Reiniciar con confirmación.** El botón del resumen pide un segundo clic («Sí, empezar de cero») y no toca los
  historiales de pulso ni de voz.
- **Accesibilidad.** El anillo es decorativo (`aria-hidden`); el tiempo vive en una región `role="timer"` con
  `aria-live="polite"` que anuncia los minutos restantes y los hitos, y las animaciones se apagan con
  `prefers-reduced-motion`.

## Decisiones de copy

El texto también se revisa: hay frases que el capítulo decidió no usar y que no deben volver.

- **«Estrés» fuera de Pulso.** La rueda mide un **índice de activación** (pulso + HRV), con la etiqueta «calma /
  activación / carga alta» y una línea que aclara que no es una medida clínica de estrés. El tagline habla de pulso,
  variabilidad y respiración estimada, no de «nivel de estrés en tiempo real».
- **«IA» fuera del Jardín.** Es un asesor por reglas: el tagline dice «control local por reglas», el botón dice
  «asesor auto / manual» y el panel «asesor local · reglas + series». Las imágenes del capítulo sí son generadas con
  IA y eso se sigue diciendo, porque es cierto.
- **Voz distingue dos botones.** «Escuchar mi grabación» reproduce tu audio real (el que acabas de grabar);
  «Voz aproximada (navegador)» es la síntesis, que solo aproxima tono y velocidad. Antes el primero decía «Escuchar
  mi voz» y se confundía con un clon.
- **SQI sin relleno.** Sin señal se muestra `SQI —`, no `SQI 000%`; con señal, el porcentaje tal cual (0–100).
- **Tres ventanas, etiquetadas.** `FFT 20 s` para el pulso, `60 s` para la respiración por RSA y `72 s` para la HRV
  del historial. La pantalla lo resume en una línea y el `title` del rótulo lo explica.
- La guardia vive en `tests/ui/copy.test.ts`: lee las fuentes y falla si reaparecen «nivel de estrés», «IA local»,
  «Escuchar mi voz», `padStart(3` o la jerga «tono autonómico».

## Anexos editoriales

Al final del capítulo hay dos anexos y, en cada demo, dos listas que evitan prometer de más.

- **Glosario** (`#glosario`, 13 términos): PPG, rPPG, SQI, HRV, RMSSD, RSA, perfusión, FFT, YIN, F0, centroide
  espectral, EC y pH. Cada uno es un `<details>` con una frase, sin fórmulas. Los términos enlazados desde la
  cabecera de cada demo apuntan a `#glosario-<id>`; al llegar por el ancla el término se abre solo y el
  `scroll-margin-top` lo deja por debajo de la cabecera fija.
- **Referencias** (`#referencias`): 13 trabajos agrupados por demo, con DOI o repositorio. Los enlaces abren en
  pestaña nueva con `rel="noopener noreferrer"`. Tres van sin enlace a propósito (YIN 2002, X-Vectors 2018 y
  Resh 2012): prefiero citarlos sin URL antes que inventar un identificador.
- **Qué no funciona / Cómo continuar**: en cada proyecto, cuatro límites reales y tres pasos siguientes
  (`src/content/projectExtra.ts`). El texto de los límites está escrito contra lo que hace el código, no contra
  lo que molaría que hiciera.

Los tests de `tests/ui/content.test.tsx` fijan el contrato: 13 términos con ids únicos, todos los enlaces del
glosario resuelven, las referencias se agrupan por demo y todos los enlaces externos son `_blank` +
`noopener noreferrer`.

## Instalable y sin conexión

`public/manifest.webmanifest` declara la app (nombre, iconos de 192/512 y una variante *maskable*, atajos a
`#pulso`, `#voz` y `#jardin`). `public/sw.js` guarda el armazón del capítulo en la primera visita: las navegaciones
van a red con la caché como respaldo y los recursos con hash se sirven desde caché. Al cambiar `VERSION` en el
service worker se purgan las cachés anteriores. El armazón incluye las cuatro tipografías auto-alojadas, así que
sin conexión el capítulo se lee con su tipografía real y no con la del sistema.

El registro solo ocurre en producción (`import.meta.env.PROD`), así que `npm run dev` recarga módulos sin
interferencias. `privacidad.html` está en la lista de precache: el enlace del pie funciona sin conexión.

En Vercel, `sw.js` se sirve con `Cache-Control: public, max-age=0, s-maxage=0, must-revalidate` para que el edge no
sirva una versión vieja del worker, y `/assets/*` va con `max-age=31536000, immutable` (Vite ya les pone hash, así que
un deploy no invalida el bundle ni rompe el offline). La cabecera `Service-Worker-Allowed: /` **no es necesaria** aquí (el worker ya
vive en la raíz); se deja documentada porque sí hace falta si algún día se sirve desde `/assets/sw.js`. Los iconos
maskable llevan el símbolo al 66 % del lienzo, dentro de la zona segura del 80 % que recorta Android.

## Tipografías

Se sirven desde el propio dominio, sin CDN ni peticiones a terceros. Los cuatro `.woff2` viven en `public/fonts`
(subset **latin**, que cubre el español entero: á é í ó ú ñ ü ¿ ¡ « » ·) y pesan **132 kB** en total:

| Familia | Archivo | Peso |
| --- | --- | --- |
| Instrument Serif 400 | `instrument-serif-latin-400-normal.woff2` | 20 kB |
| Instrument Serif 400 itálica | `instrument-serif-latin-400-italic.woff2` | 21 kB |
| Inter variable (100–900) | `inter-latin-wght-normal.woff2` | 49 kB |
| JetBrains Mono variable (100–800) | `jetbrains-mono-latin-wght-normal.woff2` | 39 kB |

- `@font-face` en `src/styles.css` con `font-display: swap`, `unicode-range` copiado del subset de Fontsource (así el
  navegador decide glifo a glifo igual que antes) y `format('woff2')`. Las variables cubren todos los pesos que usa
  el CSS con un solo archivo por familia.
- `index.html` precarga **los dos cortes del titular** (Instrument Serif normal e itálica), que es el LCP de la
  portada. Inter y JetBrains Mono esperan: son texto de apoyo.
- Los glifos que no están en el subset (flechas ↗ →, ≈, ×) caen a la fuente del sistema, exactamente igual que
  cuando se pedían a Google.
- Licencia: SIL Open Font License 1.1, con el texto y los titulares de las tres familias en
  [`public/fonts/OFL.txt`](public/fonts/OFL.txt).
- **Actualizar**: `npm pack @fontsource-variable/inter @fontsource-variable/jetbrains-mono @fontsource/instrument-serif`,
  copiar los `*-latin-*.woff2` a `public/fonts` y repetir sus `unicode-range` en `src/styles.css`. No hay dependencia
  de Fontsource en `package.json` a propósito: son cuatro archivos estáticos, no un paquete que ejecutar.
- Guardia: `tests/ui/fonts.test.ts` falla si vuelve un `<link>` a Google Fonts, si la CSP permite un origen externo
  de fuentes, si un `@font-face` apunta a un archivo que no existe o si sobra un `.woff2` sin usar.

## Dispositivos y responsive

El capítulo se audita con un Chromium real en 13 tamaños, de 320×568 a 2560×1440, más móvil apaisado (844×390).
Lo que se comprueba y lo que se decidió:

| Comprobación | Estado |
| --- | --- |
| Scroll horizontal | 0 px en los 13 tamaños (`scrollX` 0 tras intentar desplazarse) |
| Cabecera sticky | 61–65 px en una sola fila; se pega arriba al desplazar |
| Salto a anclas | `scroll-padding-top` se mide de la cabecera real (73–77 px), así que `#pulso`, `#glosario-ppg`… nunca quedan debajo |
| Objetivos táctiles | `.btn` 44 px, secundarios y `summary` 40, ×1 ×2 ×4 a 36 (el mínimo que cabe en 320 px sin scroll). WCAG 2.2 AA pide 24; 44 es AAA |
| Modal | `82dvh`, con scroll interno; el antetítulo no pasa bajo la ✕ en 320 px |
| Notch y barra inferior | `env(safe-area-inset-*)` en cabecera, pie y barra de privacidad |
| Texto | `.tiny` a 12 px y notas del pie a ~11,5 px en ≤ 560 px |

Puntos de ruptura: 1080 (rejillas a una columna), 900 (cabecera de una fila, el nav se desliza con degradado y se
ocultan el «por Urukais Klick» y «cap. 03 / híbridos»), 760 (márgenes de 16 px, pie en columna), 560 (nav sin
números de sección, tipografía mínima legible), 420 (marca sin texto, rueda de activación en una columna).

<p align="center">
  <img src="docs/capturas/movil-390.jpg" alt="Portada en un móvil de 390 px: cabecera de una fila con Pulso, Voz y Jardín, cronómetro 18:00 y titular a dos líneas" width="270" />
  <img src="docs/capturas/tablet-768.jpg" alt="Portada en tablet de 768 px: cabecera con marca, navegación y cronómetro, y el hero a una columna" width="420" />
</p>
<p align="center">
  <img src="docs/capturas/escritorio-1440.jpg" alt="Portada en escritorio de 1440 px: hero a dos columnas con la imagen del dedo sobre la cámara" width="760" />
</p>

<sub>Capturas reales del sitio (no arte generado): Chromium 131 a 2×, con la barra de privacidad ya descartada
pulsando «Entendido» —el estado de una segunda visita—. La primera visita la muestra: no se ha ocultado con CSS.</sub>

### Auditoría en navegador

`tests/ui` corre en jsdom: prueba comportamiento, no maquetación. Para lo que solo se ve con píxeles está
`scripts/audit-layout.mjs`, que abre el build con Chrome y falla (código 1) si aparece scroll horizontal, la
cabecera deja de pegarse, un ancla queda tapada o un objetivo táctil baja de 34 px.

```bash
npm run build && npm run preview          # en otra terminal
npm i --no-save puppeteer-core            # 9 MB, no entra en package.json
node scripts/audit-layout.mjs http://localhost:4173
# 13 viewports sin problemas.
```

Usa tu Chrome (`CHROME_PATH` o las rutas habituales). En contenedores sin Chrome cae a `@sparticuz/chromium`, que
necesita sus librerías (`libnss3`) en `LD_LIBRARY_PATH`. No se ejecuta en CI: son 110 MB de dependencia para una
pasada manual. El suelo de 36 px está justificado en la cabecera del script (WCAG 2.2 AA pide 24; 44 es AAA, y a 44
el segmentado ×1 ×2 ×4 no cabe en 320 px). Cómo ejecutarlo todo, y qué cubre cada prueba: [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Privacidad

- **No hay cookies**, ni analítica, ni publicidad, ni formularios, ni cuentas.
- Barra de aviso (`src/ui/Privacy.tsx`) que explica qué se guarda en el navegador, con botón para borrarlo.
- `privacidad.html`: aviso legal, privacidad, cookies y licencias, enlazado desde el pie.
- Aviso legal en **versión simplificada** (LSSI 34/2002, servicio sin actividad económica): titular, ubicación
  (Reus, Tarragona, España), correo de contacto y declaración explícita de que no hay venta, publicidad ni
  patrocinio. Sin NIF ni domicilio completo publicados.
- La cámara y el micrófono **solo** se piden al pulsar un botón; no hay `getUserMedia` en la carga de la página.
- **Tercero declarado: solo Vercel** (hosting y logs). Las tipografías se sirven desde `/fonts`, así que Google ya no
  recibe ninguna petición: desaparecen `fonts.googleapis.com` y `fonts.gstatic.com`.

## Modales

`src/ui/Modal.tsx` es un diálogo accesible: Escape, foco atrapado, foco devuelto al origen y cierre al pulsar fuera.

- La tarjeta del autor (`modal === 'promo'`) se abre una vez por sesión y **se cierra al hacer scroll**
  (`dismissOnScroll`).
- El diálogo de privacidad **no** se cierra al hacer scroll: el consentimiento no puede escurrirse sin que el
  usuario decida.

## Licencias

- Código: **MIT** ([`LICENSE`](LICENSE)).
- Textos e imágenes: **CC BY-NC-SA 4.0** ([`CONTENT-LICENSE.md`](CONTENT-LICENSE.md)).
- Tipografías: SIL Open Font License 1.1 (Instrument Serif, Inter, JetBrains Mono), con los archivos y el texto
  completo en [`public/fonts/OFL.txt`](public/fonts/OFL.txt).
- Imágenes generadas con IA; prompts en [`docs/prompts.md`](docs/prompts.md).

## Estructura

```
index.html             capítulo 03 (React)
privacidad.html        aviso legal, privacidad y licencias (HTML estático)
src/
  App.tsx              maquetación: hero, tres proyectos, autor, modales
  site.ts              identidad, enlaces, claves de almacenamiento
  styles.css           sistema visual + estilos de modales y página legal
  ui/Modal.tsx         diálogo accesible con cierre al hacer scroll
  ui/Privacy.tsx       barra de aviso y diálogo de privacidad
  pulso/ppg.ts         resampleo, biquads RBJ, FFT radix-2, SQI, estrés, RSA, perfusión
  pulso/analysis.ts    runAnalysis(): implementación única para worker y hilo principal
  pulso/ppgClient.ts   worker con transferibles, una petición en vuelo y fallback
  pulso/ppg.worker.ts  worker del análisis (start/stop)
  share/card.ts        tarjetas PNG 1200×630 (pulso, voz, jardín)
  share/ShareCard.tsx  botón, previsualización con alt y descarga/compartir
  content/Glossary.tsx     anexo de glosario (13 términos desplegables)
  content/References.tsx   anexo de referencias por demo
  content/projectExtra.ts  límites y siguientes pasos de cada proyecto
  session/SessionHint.tsx  aviso «esta medición no está en ninguna sesión»
  voz/speech.ts        parámetros de síntesis, guion del diario y voz en español
  jardin/GardenVoice.tsx   «leer con mi voz aproximada»
  session/store.ts     tiempo activo, caducidad a 12 h y persistencia de la sesión
  session/SessionTimer.tsx  cronómetro circular, hitos, resumen y reinicio confirmado
  voz/voice.ts         YIN, centroide espectral, perfil exportable
  jardin/sim.ts        modelo de estados, asesor por reglas, diario
public/fonts/          .woff2 auto-alojados (subset latin) + OFL.txt
public/img/            imágenes del capítulo
public/og.png          imagen social 1200×630
docs/prompts.md        prompts de las imágenes y montaje del OG
docs/capturas/         capturas reales del sitio (móvil, tablet, escritorio)
scripts/audit-layout.mjs  auditoría de layout en Chromium (opt-in, sin dependencias en package.json)
tests/ppg.test.ts      comprobaciones de la cadena de señal con señales sintéticas
tests/ui/              Vitest + testing-library: cronómetro, caducidad, borrado, worker, tarjetas, voz, anexos,
                       copy, tipografías y layout
public/sw.js           service worker (precache del armazón, offline)
public/manifest.webmanifest  manifest instalable
vitest.config.ts       entorno jsdom para tests/ui
```

## Verificar el despliegue

`docs/verificacion-manual.md` es la pasada manual, en orden: la trampa de las *deployment URLs* congeladas, los
ajustes de Vercel (Git, Deployment Protection, redeploy), un fragmento de consola que dice en tres segundos si el
alias sirve `master`, el recorrido por demos y una tabla de síntoma → causa. Si algo no aparece en producción,
empieza por ahí: casi siempre es un build viejo, no un bug.

## Desplegar

Sitio estático de Vite. En Vercel: framework **Vite**, build `npm run build`, salida `dist`. `vercel.json` añade:

- `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`.
- `Permissions-Policy: camera=(self), microphone=(self), geolocation=(), payment=(), usb=()`.
- `Content-Security-Policy` cerrada a `'self'`: `font-src 'self'` (tipografías auto-alojadas), `style-src 'self'
  'unsafe-inline'`, `media-src blob:` para la reproducción de la grabación de voz, `object-src 'none'` y
  `frame-ancestors 'self'`. No queda ningún origen externo permitido.
- `script-src` incluye `'unsafe-inline'` porque el JSON-LD y el arranque de Vite son `<script>` inline; no hay
  scripts de terceros.
- Caché de una semana para `/img/*`, `/fonts/*` y `/og.png`.

`frame-ancestors 'self'` impide embeber la web en otros dominios. Si algún día quieres incrustar las demos en
`urukais.com`, cambia esa directiva por `frame-ancestors 'self' https://urukais.com`.

## Pendiente

1. Añadir el dominio en Vercel y el `CNAME` en OVH (pasos arriba). Hasta entonces producción responde en el
   dominio del proyecto, aunque el canonical ya apunte al definitivo.
2. Confirmar que `contacto@urukais.com` existe y responde; si no, cambiarlo en `privacidad.html`.
3. Repetir las capturas de `docs/capturas` cuando cambie la portada (`scripts/audit-layout.mjs` no las genera: se
   toman con Chrome a 2× y se convierten a JPEG).
4. Sustituir la tarjeta promocional del autor si se prefiere otro mensaje.
5. Actualizar a Vitest 4 (y Vite 6) para cerrar los avisos de dependencias de desarrollo (`tinypool`, `esbuild`);
   producción ya está en 0 vulnerabilidades. Revisado en diciembre de 2026: no bloquea, pero conviene no dejarlo
   envejecer.

## Límites honestos

- La HRV medida con la cámara es orientativa; no sustituye a un ECG.
- El medidor de Pulso es un **índice de activación** (0 = calma, 100 = carga alta) que mezcla pulso y HRV. No es un
  «nivel de estrés» y la UI lo dice en pequeño debajo de la rueda: la HRV óptica no permite sostener ese claim.
- La respiración es una **estimación por RSA** (arritmia sinusal respiratoria), no una espirometría: con ventanas de
  menos de 40 s se marca «inestable» a propósito y la UI pide más señal.
- La perfusión es un **ratio AC/DC relativo** de la señal cruda, útil para comparar dentro de una misma sesión. No es
  el índice de perfusión clínico de la pulsioximetría.
- El simulador del jardín usa física plausible, no agronomía certificada (1 día ≈ 43 s), y limita las trazas de pH
  automáticas a una cada 4 horas simuladas para que el registro sea legible.
- El «asesor» del jardín son reglas priorizadas sobre bandas agronómicas, no IA: por eso el copy dice «control
  local» y «asesor local». El siguiente paso sí sería un modelo pequeño sobre la serie histórica.
- La respiración se estima por arritmia sinusal respiratoria (RSA) y la perfusión es una relación AC/DC relativa: son
  señales útiles para comparar dentro de una misma sesión, no medidas clínicas.
- El historial (10 lecturas por demo) y el estado de la sesión viven en `localStorage`; borrar datos del sitio los
  elimina por completo.
- El worker asume que el sitio se sirve en la **raíz del dominio** (Vite genera `/assets/...` con `base: '/'`). Si
  algún día se publica en un subdirectorio, hay que pasar a `base: './'` y revisar rutas.
- La lectura del jardín usa la voz instalada en tu sistema, no una clonación: si no hay voces en español, suena con
  la que haya, y en navegadores sin `speechSynthesis` el botón simplemente no aparece.
- El Web Worker no cambia la precisión: solo dónde se calcula. Si el navegador no lo soporta, la misma función corre
  en el hilo principal y la página puede ir algo menos fluida.
- El latido del cronómetro suma como mucho **5 segundos por vuelta**: si el sistema apaga la pantalla o congela la
  pestaña con una demo activa, la sesión avanza a saltos y no recupera el tiempo congelado. Es deliberado: el reloj
  mide tiempo activo, no tiempo transcurrido.
