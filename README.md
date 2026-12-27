# 18.minutos · 03 — Híbridos bio-digitales

Sitio editorial de una sola página con tres prototipos **que funcionan de verdad en el navegador**.
Sin backend, sin cuentas, sin cookies y sin telemetría: la cámara, el micrófono y los datos del jardín se quedan
en la pestaña.

Hecho por **[Urukais Klick](https://urukais.com)** — Manuel Casimiro Carrasco, desarrollador web en **Reus**
(Baix Camp, Tarragona).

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

## Identidad y marca

- Autoría: **Urukais Klick**, Manuel Casimiro Carrasco, Reus (Tarragona).
- `src/site.ts` concentra nombre, ciudad, enlaces, año y claves de almacenamiento.
- `index.html` incluye JSON-LD (`Person`, `ProfessionalService`, `WebPage`), Open Graph y Twitter Card.
- `public/og.png` (1200×630) es la imagen social, compuesta sobre arte generado con IA.

## Privacidad

- **No hay cookies**, ni analítica, ni publicidad, ni formularios.
- Barra de aviso (`src/ui/Privacy.tsx`) que explica qué se guarda en el navegador, con botón para borrarlo.
- `privacidad.html`: aviso legal, privacidad, cookies y licencias, enlazado desde el pie.
- Se declara el único tercero con efecto real: Google Fonts (recibe la IP al servir las tipografías). Auto-alojarlas
  es la siguiente tarea.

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

Sitio estático de Vite. En Vercel: framework **Vite**, build `npm run build`, salida `dist` (también en
`vercel.json`, que añade `Permissions-Policy` para cámara y micrófono).

## Pendiente antes de considerarlo «publicado»

1. Completar en `privacidad.html` los datos fiscales marcados en ámbar (`NIF`, dirección completa, correo).
2. Confirmar el dominio final: ahora todo apunta a `https://18-minutos.vercel.app` en `index.html`,
   `privacidad.html`, `robots.txt` y `sitemap.xml`.
3. Auto-alojar las tipografías para eliminar la petición a Google Fonts.
4. Sustituir la tarjeta promocional del autor si se prefiere otro mensaje.

## Límites honestos

- La HRV medida con la cámara es orientativa; no sustituye a un ECG.
- El simulador del jardín usa física plausible, no agronomía certificada (1 día ≈ 43 s).
- La «IA» del jardín son reglas priorizadas sobre bandas agronómicas; el siguiente paso es un modelo pequeño sobre
  la serie histórica.
