# Verificación manual del despliegue

El código no puede comprobar cómo se ve un despliegue: no hay navegador en el entorno de desarrollo. Este documento
es la pasada que sí lo comprueba, en orden, cuando el dominio de producción sirva `master`.

## 0. La trampa que ya nos costó una ronda

Las URL del tipo `fin-26-9u71j39r5-urukais-klick.vercel.app` son **deployment URLs**: apuntan a un commit concreto y
se quedan congeladas para siempre. Nunca se actualizan. Un capítulo “sin cronómetro, sin tarjetas, sin glosario”
casi siempre es eso: un enlace viejo, no un build roto.

- **Bien**: el dominio (**`18minutos.urukais.com`**), que es el `canonical` del HTML.
- **Mal**: cualquier URL con un hash largo en el subdominio, o con `-git-<rama>`.

El alias `fin-26.vercel.app` ya no existe: se retiró al conectar el dominio (28-12-2026). Los enlaces viejos a él
devuelven error; es esperado.

## 1. Vercel, en este orden

1. **Settings → Git**: el proyecto debe estar conectado a `urukaisk-maker/18.minutos`, rama de producción `master`.
   Sin esto, un merge no despliega nada.
2. **Settings → Deployment Protection**: *Vercel Authentication* bloquea los previews por defecto. Comprueba que
   **Production** no está protegido; si lo está, desactívalo (o deja protegido solo preview). Un muro de login en
   producción invalida el capítulo entero.
3. **Deployments → Redeploy** del último commit de `master` (o un merge nuevo). Debe terminar en `Ready`.
4. Abre el **dominio** (`https://18minutos.urukais.com`), no una deployment URL.

Decisiones ya tomadas (28-12-2026), para no volver a discutirlas:

- **Se mantiene el CNAME genérico** (`cname.vercel-dns.com`). Vercel recomienda su destino por proyecto
  (`<hash>.vercel-dns-017.com`), pero eso es un aviso, no un error: el dominio funciona. Cambiarlo sin
  `fin-26.vercel.app` detrás añade riesgo en la primera hora de propagación a cambio de cero ganancia funcional.
  Si algún día se cambia, se edita **solo el campo destino** del CNAME en OVH, y se vuelve a comprobar §2.b.
- **`fin-26.vercel.app` se re-añade** en *Settings → Domains* como red de seguridad: si el DNS de `urukais.com`
  falla, queda un alias del proyecto al que caer. No es urgente y no bloquea nada.

## 2. Huella del build, en 3 segundos

Con el dominio abierto, `Ctrl+U` (ver código) y busca:

| Señal | Build de `master` | Build viejo |
| --- | --- | --- |
| `fonts.googleapis.com` | no aparece | aparece |
| `rel="preload" … /fonts/…woff2` | aparece dos veces | no aparece |
| Chunks con hash | **5**: `PulsoLab`, `VozLab`, `JardinLab`, `ShareCard`, `ppg.worker` | ninguno, o los labs dentro de `main` |
| `styles-*.css` | 40,77 kB (con las fuentes y los bloques de ≤900 px) | ~30 kB |

O pega esto en la consola de DevTools, ya con la página cargada:

```js
(() => {
  const src = document.documentElement.outerHTML
  console.table({
    'build con fuentes locales': !!document.querySelector('link[rel=preload][href^="/fonts/"]'),
    'sin Google Fonts': !/googleapis|gstatic/.test(src),
    'cronómetro': !!document.querySelector('.session-timer'),
    'glosario': !!document.querySelector('#glosario'),
    'referencias': !!document.querySelector('#referencias'),
    'bloques qué no funciona / cómo continuar': document.querySelectorAll('.reality-block').length,
    'botones de tarjeta': [...document.querySelectorAll('button')].filter((b) => /crear tarjeta png/i.test(b.textContent)).length,
  })
})()
```

Esperado: `true, true, true, true, true, 6, 3`. Si `bloques` sale `0` y `glosario` `false`, el build no es de
`master` (o falta un PR): no sigas con la lista, arregla el despliegue primero.

### 2.b La huella que no engaña: los nombres con hash

Los nombres de `assets/` llevan el hash del **contenido**. Si el dominio sirve un archivo que no existe en tu
`dist/`, no es tu build; y si sirve exactamente el mismo nombre, el archivo es idéntico byte a byte. Se comprueba
sin abrir el navegador:

```bash
npm run build && ls dist/assets/          # tu build, recién hecho
curl -sI https://18minutos.urukais.com/assets/styles-BqU_daQm.css | head -1   # 200 = es ese
```

En el merge del PR #11 (`61a0161`), un build de `master` daba:

| Archivo | Tamaño | Chunks |
| --- | --- | --- |
| `main-CXJhjQMC.js` | 186,86 kB (61,94 gzip) | `PulsoLab-CMZWllmp.js`, `VozLab-BqwaAbfX.js`, `JardinLab-Clh8qAXj.js`, `ShareCard-C-yFV5Le.js`, `ppg.worker-CbKuNjbS.js` |
| `styles-BqU_daQm.css` | 40,77 kB (9,58 gzip) | — |
| `index.html` / `privacidad.html` | 5,10 / 9,63 kB | — |

**59 módulos** transformados (`✓ 59 modules transformed`). Los hashes cambian con cada cambio de contenido, así que
lo que manda siempre es tu `dist/` local: la tabla sirve para reconocer un build de esa fecha, no como valor fijo.

Un build con **42 módulos, 30,71 kB de CSS y sin chunks** es anterior al *code splitting* (`09895d5`): si aparece en
un redeploy, se relanzó un despliegue viejo, no `master`.

## 3. Recorrido: doce pasos, en este orden

**Empieza en una ventana privada.** En incógnito no hay service worker registrado ni caché: ves exactamente lo que
ve alguien que llega por primera vez. Y resuelve la ambigüedad de raíz — si algo falla en privada pero va en normal,
es caché del SW; si falla en las dos, es código o despliegue.

| # | Paso | Esperado |
| --- | --- | --- |
| 1 | Carga de la portada | Hero a dos columnas, tres demos y anexos; sin huecos ni saltos de maquetación |
| 2 | DevTools → Network | Ni `fonts.googleapis.com` ni `fonts.gstatic.com`; sí `Instrument Serif` desde `/fonts` |
| 3 | Layout a 320 / 390 / 768 / 1440 | Nav en una fila, sin scroll horizontal, anclas que dejan el destino bajo la barra |
| 4 | Cronómetro | `18:00` y «sin empezar»; «Empezar» → anillo y hitos 4′ / 12′ / 18′; resumen exporta `.txt` |
| 5 | Aviso «sin sesión» | Medir en Pulso sin pulsar Empezar → aviso en la zona de lecturas; con «Empezar sesión» desaparece |
| 6 | Tarjetas PNG | Botón en cada demo → modal 1200×630 con `alt` y descarga `18minutos-<demo>-AAAAMMDD-HHmm.png`; abrir el PNG |
| 7 | Anexos | Glosario desplegable, referencias por demo, «qué no funciona» + «cómo continuar» en las tres |
| 8 | Cámara | Permiso **al pulsar**, nunca al cargar; negar → mensaje claro sin romperse; conceder → PPG con dedo real |
| 9 | Micrófono | Igual; F0 / brillo / cadencia; «Escuchar mi grabación», «Voz aproximada (navegador)», exportar `.json` |
| 10 | Jardín | «Pausa» / ×1 ×2 ×4, asesor auto y manual, pH roto a propósito; leer el diario con voz si hay perfil |
| 11 | Privacidad | Barra visible; «Entendido» la descarta; el botón de borrar limpia las claves `18m.*` (Application → Local Storage) |
| 12 | Service worker | Application → Service Workers: `18m-v6` registrado y activo |

Detalles que no caben en la tabla:

**Cronómetro.** Los hitos aparecen al avanzar, no de golpe al cargar. El archivo se llama
`18minutos-sesion-AAAAMMDD-HHmm.txt`.

**Pulso.** BPM en `ppm`, rueda de **activación** (no «estrés») con la línea «índice orientativo…» debajo, `SQI —`
sin señal y `SQI NN%` con señal, y la línea de ventanas `20 s (FFT) · 60 s (respiración) · 72 s (HRV)`. «Modo demo»
funciona sin cámara.

**Tarjetas.** Descarga dos veces seguidas: el segundo intento debe funcionar (el blob se libera solo al cerrar).
Abre el PNG descargado y mira que las cifras estén ahí, no solo que el archivo exista.

**Aviso «sin sesión».** No arranca nada solo. También sale en el Jardín cuando el diario ya tiene entradas.
Desaparece al empezar sesión, al descartarlo o al terminar la medición.

**Voz.** Dos botones distintos: «Escuchar mi grabación» (tu audio real) y «Voz aproximada (navegador)» (la síntesis).

**Anexos.** Los enlaces de cabecera de cada demo (`PPG · SQI · HRV · RSA`) saltan a `#glosario-ppg` y **abren ese
término**. «Referencias» agrupa por demo y abre en pestaña nueva.

## 4. Móvil real

- Cámara: solo por HTTPS (Vercel lo sirve) y solo tras pulsar el botón.
- Descarga de la tarjeta en **iOS Safari**: comprobar que el enlace `download` guarda el PNG o lo abre para
  compartir; es el punto que ninguna prueba automática cubre.
- Instalable: «Añadir a pantalla de inicio» y abrir sin conexión después de la primera visita (las fuentes ya están
  en el precache del service worker).

## 5. Validadores sociales

Facebook (*Sharing Debugger*), X (*Card Validator*) y LinkedIn (*Post Inspector*) con
`https://18minutos.urukais.com/`. Necesitan hacer *fetch* del `og:image` desde el `canonical`, así que no tienen
nada que decir hasta que el dominio resuelva.

- **Comprobación previa, 5 segundos:** abre `https://18minutos.urukais.com/og.png` en el navegador. Si carga
  (1200×630, 327 kB), el problema está en el validador, no en el sitio.
- **Facebook y LinkedIn cachean con ganas.** Si el primer intento sale sin imagen, espera cinco minutos y pulsa
  *Scrape Again* / *Post Inspector* otra vez. No cambies el `og:image` por eso.
- **X tarda a veces horas.** No bloquea nada.

## 6. Si algo no cuadra

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| Muro de login | Deployment Protection en producción | desactivar para Production |
| Sin cronómetro, sin glosario, `fonts.googleapis.com` en el HTML | build viejo o deployment URL | abrir el dominio; redeploy de `master` |
| El dominio sigue viejo tras redeploy | caché del service worker | abrir en incógnito; si ahí va, recargar dos veces o *Clear storage* |
| Las cifras del jardín «no se mueven» | simulación en pausa | «Pausa»/velocidad ×1 ×2 ×4 |
| `SQI —` siempre | poca luz o dedo mal colocado | tapar la cámara entera, sin mover |

## 7. Resultados de la última pasada

Se apunta aquí, con fecha y commit, lo que **se comprobó de verdad**. Una tabla vacía es información: significa que
ese paso no se ha mirado todavía.

Formato de cada fila: fecha (AAAA-MM-DD), commit de `master` sobre el que se probó, y el resultado. Si algo falló, se
escribe el síntoma y el error de consola, no «falla».

| Fecha | Commit | Paso | Resultado |
| --- | --- | --- | --- |
| — | — | Pasos 1–12 (escritorio) | pendiente |
| — | — | Validadores (Facebook / X / LinkedIn) | pendiente |
| — | — | iOS Safari físico: `dvh`, notch, descarga de tarjeta PNG | pendiente |
| — | — | Cámara y micrófono en móvil real | pendiente |
| 2026-12-28 | `b01cce3` | Dominio, TLS, build servido (`styles-BqU_daQm.css`, `sw.js` `18m-v6`), `privacidad.html` | ✅ comprobado desde servidor, no en navegador |
