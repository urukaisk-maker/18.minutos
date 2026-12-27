# 18.minutos · 03 — Híbridos bio-digitales

Sitio editorial de una sola página con tres prototipos **que funcionan de verdad en el navegador**.
Sin backend, sin cuentas, sin cookies y sin telemetría: la cámara, el micrófono y los datos del jardín se quedan
en la pestaña.

Hecho por **[Urukais Klick](https://urukais.com)** — Manuel Casimiro Carrasco, desarrollador web en **Reus**
(Baix Camp, Tarragona). Publicado en **<https://18minutos.urukais.com>**.

| Sección | Qué hace en esta página | Qué falta para el mundo físico |
| --- | --- | --- |
| **3.1 Pulso** | Lee PPG desde la cámara: rejilla a 30 Hz, cociente R/(R+G+B), pasa-banda, FFT, calidad de señal (SQI), BPM y HRV (RMSSD) → nivel de estrés. Incluye señal sintética para probar sin cámara. | Nada: ya mide. La precisión depende de tapar la cámara y de la luz. |
| **3.2 Voz** | Graba 30–45 s, estima tono fundamental con YIN, brillo espectral, rango p10–p90, cadencia y una huella de tono; exporta el perfil estadístico en JSON. | El clon real: 20–30 min de audio limpio + fine-tune (XTTS v2 / Piper) en una GPU local. El navegador solo compara prosodia con su propio TTS. |
| **3.3 Jardín** | Simulador de hidroponía (pH, EC, temperatura, humedad, luz, depósito), asesor de reglas local, registro, diario visual de crecimiento con exportación a CSV. | ESP32 + sonda de pH + sensor de EC publicando por MQTT; el mismo diario, con datos reales. |

## Arrancar

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # dist/  (index.html + privacidad.html)
```

La cámara y el micrófono requieren `https://` o `localhost`. En una vista previa embebida puede hacer falta abrir
la página en una pestaña nueva para conceder permisos.

## Identidad, dominio y marca

- Autoría: **Urukais Klick**, Manuel Casimiro Carrasco, Reus (Tarragona).
- Dominio canónico: **https://18minutos.urukais.com** en `canonical`, `og:url`, `og:image`,
  `twitter:image`, `robots.txt` y `sitemap.xml`.
- `src/site.ts` concentra nombre, ciudad, enlaces, año y claves de almacenamiento.
- `index.html` incluye JSON-LD (`Person`, `ProfessionalService`, `WebPage`), Open Graph y Twitter Card.
- `public/og.png` (1200×630) es la imagen social, compuesta sobre arte generado con IA.

### Configurar el dominio

1. En Vercel, proyecto → *Settings → Domains*: añadir `18minutos.urukais.com`.
2. En OVH, zona DNS de `urukais.com`: `CNAME 18minutos → cname.vercel-dns.com`.
3. El certificado lo emite Vercel al detectar el CNAME. Canonical y OG ya apuntan ahí.

Nota: este repo **no** lleva archivo `CNAME` (eso es de GitHub Pages); en Vercel el dominio se configura en el
proyecto.

## Privacidad

- **No hay cookies**, ni analítica, ni publicidad, ni formularios, ni cuentas.
- Barra de aviso (`src/ui/Privacy.tsx`) que explica qué se guarda en el navegador, con botón para borrarlo.
- `privacidad.html`: aviso legal, privacidad, cookies y licencias, enlazado desde el pie.
- Aviso legal en **versión simplificada** (LSSI 34/2002, servicio sin actividad económica): titular, ubicación
  (Reus, Tarragona, España), correo de contacto y declaración explícita de que no hay venta, publicidad ni
  patrocinio. Sin NIF ni domicilio completo publicados.
- La cámara y el micrófono **solo** se piden al pulsar un botón; no hay `getUserMedia` en la carga de la página.
- Se declaran los terceros con efecto real: Vercel (hosting y logs) y Google Fonts (recibe la IP). Auto-alojar las
  tipografías es la siguiente tarea.

## Modales

`src/ui/Modal.tsx` es un diálogo accesible: Escape, foco atrapado, foco devuelto al origen y cierre al pulsar fuera.

- La tarjeta del autor (`modal === 'promo'`) se abre una vez por sesión y **se cierra al hacer scroll**
  (`dismissOnScroll`), que es el gesto que pidió el cliente.
- El diálogo de privacidad **no** se cierra al hacer scroll: el consentimiento no puede escurrirse sin que el
  usuario decida.

## Licencias

- Código: **MIT** (`LICENSE`).
- Textos e imágenes: **CC BY-NC-SA 4.0** (`CONTENT-LICENSE.md`).
- Tipografías: SIL Open Font License (Instrument Serif, Inter, JetBrains Mono).
- Imágenes generadas con IA; prompts en `docs/prompts.md`.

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
  pulso/ppg.ts         resampleo, biquads RBJ, FFT radix-2, SQI, estrés
  voz/voice.ts         YIN, centroide espectral, perfil exportable
  jardin/sim.ts        modelo de estados, asesor por reglas, diario
public/img/            imágenes del capítulo
public/og.png          imagen social 1200×630
docs/prompts.md        prompts de las imágenes y montaje del OG
```

## Desplegar

Sitio estático de Vite. En Vercel: framework **Vite**, build `npm run build`, salida `dist`. `vercel.json` añade:

- `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`.
- `Permissions-Policy: camera=(self), microphone=(self), geolocation=(), payment=(), usb=()`.
- `Content-Security-Policy` con `default-src 'self'`, Google Fonts permitido en `style-src`/`font-src`,
  `media-src blob:` para la reproducción de la grabación de voz, `object-src 'none'` y `frame-ancestors 'self'`
  para que nadie embeba las demos con cámara ajena.
- `script-src` incluye `'unsafe-inline'` porque el JSON-LD y el arranque de Vite son `<script>` inline; no hay
  scripts de terceros.
- Caché de una semana para `/img/*` y `/og.png`.

`frame-ancestors 'self'` impide embeber la web en otros dominios. Si algún día quieres incrustar las demos en
`urukais.com`, cambia esa directiva por `frame-ancestors 'self' https://urukais.com`.

## Pendiente

1. Añadir el dominio en Vercel y el `CNAME` en OVH (pasos arriba). Hasta entonces producción responde en el
   dominio del proyecto, aunque el canonical ya apunte al definitivo.
2. Confirmar que `contacto@urukais.com` existe y responde; si no, cambiarlo en `privacidad.html`.
3. Auto-alojar las tipografías para eliminar la petición a Google Fonts.
4. Sustituir la tarjeta promocional del autor si se prefiere otro mensaje.

## Límites honestos

- La HRV medida con la cámara es orientativa; no sustituye a un ECG.
- El simulador del jardín usa física plausible, no agronomía certificada (1 día ≈ 43 s).
- La «IA» del jardín son reglas priorizadas sobre bandas agronómicas; el siguiente paso es un modelo pequeño sobre
  la serie histórica.
