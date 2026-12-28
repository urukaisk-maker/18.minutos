# Verificación manual del despliegue

El código no puede comprobar cómo se ve un despliegue: no hay navegador en el entorno de desarrollo. Este documento
es la pasada que sí lo comprueba, en orden, cuando el alias de producción sirva `master`.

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

## 2. Huella del build, en 3 segundos

Con el alias abierto, `Ctrl+U` (ver código) y busca:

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

Los nombres de `assets/` llevan el hash del **contenido**. Si el alias sirve un archivo que no existe en tu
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

## 3. Recorrido por demos

**Cronómetro (cabecera).** Muestra `18:00` y «sin empezar». Al pulsar **Empezar** arranca y solo entonces cuenta.
Los hitos aparecen al avanzar; el resumen se abre desde el propio cronómetro y **exporta un `.txt`**
(`18minutos-sesion-AAAAMMDD-HHmm.txt`).

**3.1 Pulso.** «Activar cámara» pide permiso y muestra vídeo + onda. «Modo demo» funciona sin cámara. Comprueba:
BPM en `ppm`, rueda de **activación** (no «estrés») con la línea «índice orientativo…» debajo, `SQI —` sin señal y
`SQI NN%` con señal, y la línea de ventanas `20 s (FFT) · 60 s (respiración) · 72 s (HRV)`.

**Aviso «sin sesión».** Con una medición en marcha y sin haber pulsado Empezar, aparece dentro de la zona de
lecturas: «Esta medición no está en ninguna sesión» + **Empezar sesión** + × para descartarlo. No arranca nada solo.
En el Jardín sale cuando el diario ya tiene entradas. Desaparece al empezar sesión, al descartarlo o al terminar la
medición.

**Tarjetas PNG.** En cada demo, «Crear tarjeta PNG» abre el modal con la previsualización (1200×630), un `alt` con
las cifras y un enlace de descarga `18minutos-<demo>-AAAAMMDD-HHmm.png`. Descarga dos veces seguidas: el segundo
intento debe funcionar (el blob se libera solo al cerrar).

**3.2 Voz.** Graba (permiso de micrófono), mide tono/brillo/cadencia. Dos botones distintos: **«Escuchar mi
grabación»** (tu audio real) y **«Voz aproximada (navegador)»** (la síntesis). Exporta el perfil `.json`.

**3.3 Jardín.** «Pausa»/×1×2×4, «asesor auto/manual», «asesor local · reglas + series». Rompe el pH con los botones
y mira cómo responde el asesor. **«Leer con mi voz»** solo aparece si hay perfil de voz y diario: lee las últimas
cuatro entradas con la voz del sistema y se cancela al salir de la sección.

**Anexos.** En el pie, «Glosario» y «Referencias». Los enlaces de la cabecera de cada demo (`PPG · SQI · HRV · RSA`)
saltan a `#glosario-ppg` y **abren ese término**. «Referencias» agrupa por demo y abre en pestaña nueva.

## 4. Móvil real

- Cámara: solo por HTTPS (Vercel lo sirve) y solo tras pulsar el botón.
- Descarga de la tarjeta en **iOS Safari**: comprobar que el enlace `download` guarda el PNG o lo abre para
  compartir; es el punto que ninguna prueba automática cubre.
- Instalable: «Añadir a pantalla de inicio» y abrir sin conexión después de la primera visita (las fuentes ya están
  en el precache del service worker).

## 5. Si algo no cuadra

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| Muro de login | Deployment Protection en producción | desactivar para Production |
| Sin cronómetro, sin glosario, `fonts.googleapis.com` en el HTML | build viejo o deployment URL | abrir el alias; redeploy de `master` |
| El alias sigue viejo tras redeploy | caché del service worker | recargar dos veces o *DevTools → Application → Clear storage* |
| Las cifras del jardín «no se mueven» | simulación en pausa | «Pausa»/velocidad ×1 ×2 ×4 |
| `SQI —` siempre | poca luz o dedo mal colocado | tapar la cámara entera, sin mover |
