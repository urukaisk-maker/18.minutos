# Contribuir

Capítulo estático de un solo autor, pero con una regla: **fiabilidad antes que optimización**. Si algo no se ha
comprobado, se dice; si se ha comprobado en un navegador de verdad, se dice también, con qué navegador.

## Lo básico

```bash
npm ci                # Node 22 (está en .nvmrc: los tests de DSP usan --experimental-strip-types)
npm run dev           # http://localhost:5173
npm run build         # dist/
npm test              # 92 comprobaciones: 9 de DSP (node:test) + 83 de UI (Vitest + jsdom)
```

`npm test` es lo que corre el CI en cada PR y en cada push a `master`: `npm ci`, `tsc --noEmit`, `npm test` y
`npm run build`, con Node leído de `.nvmrc`, `permissions: contents: read`, `concurrency` y `timeout-minutes: 10`.
El workflow **no despliega** (eso es Vercel) y **no valida Vercel**: un CI verde no garantiza que producción sirva
este commit. Para eso está [`docs/verificacion-manual.md`](docs/verificacion-manual.md).

## Qué cubre cada tipo de prueba, y qué no

| Frente | Cómo se comprueba | Límite honesto |
| --- | --- | --- |
| Señal (FFT, YIN, RSA, filtros, jardín) | `tests/ppg.test.ts` con señales sintéticas | Son señales sintéticas: no sustituyen a una medición real |
| Comportamiento (sesión, caducidad, `localStorage`, worker, tarjetas, voz, anexos) | `tests/ui/*` con jsdom | jsdom no maqueta: no ve desbordamientos ni tamaños |
| Copy | `tests/ui/copy.test.ts` (lee las fuentes) | Solo fija los patrones concretos que ya fallaron; una frase nueva que sobrevenda pasaría |
| Tipografías | `tests/ui/fonts.test.ts` | Comprueba que no se piden a terceros y que los archivos existen; no prueba el render |
| Layout | `tests/ui/layout.test.ts` (unitario de `stickyOffset` + 5 ratchets de CSS) y `scripts/audit-layout.mjs` en Chromium | Los ratchets son de patrones concretos; solo la auditoría ve píxeles |

Los **ratchets** (`copy`, `fonts`, `layout`) leen el código como texto y fallan si vuelve un patrón ya corregido. No
son un guard general del estilo «esto no puede romperse»: son «estos errores concretos no vuelven». Lo general se
mira en la auditoría y en la pasada manual.

## Auditoría de layout en un navegador

Las pruebas de jsdom no ven la maquetación. `scripts/audit-layout.mjs` abre el build con Chrome y falla (código 1) si
hay scroll horizontal, la cabecera deja de pegarse, un ancla queda tapada o un objetivo táctil baja de 36 px.

```bash
npm run build && npm run preview            # en otra terminal
npm i --no-save puppeteer-core              # 9 MB, se queda en node_modules: no entra en package.json
node scripts/audit-layout.mjs http://localhost:4173
# 13 viewports sin problemas.
```

- Usa el Chrome que ya tengas (`CHROME_PATH`, o las rutas habituales de macOS/Linux/Windows).
- En contenedores sin Chrome cae a `@sparticuz/chromium` (`npm i --no-save @sparticuz/chromium`), que en Linux
  mínimo necesita sus librerías: extrae `node_modules/@sparticuz/chromium/bin/al2023.tar.br` y añade
  `export LD_LIBRARY_PATH=/tmp/al2023/lib:$LD_LIBRARY_PATH`.
- **No está en `package.json` a propósito**: son 110 MB de dependencia para una pasada manual, no para cada `npm i`.
  Tampoco corre en CI.
- El suelo de 36 px del script está justificado en su cabecera: WCAG 2.2 AA pide 24, AAA y Apple HIG piden 44, y en
  este diseño lo único por debajo de 40 es el segmentado ×1 ×2 ×4, porque a 44 no cabe en 320 px sin scroll.

## Capturas del README

Las de `docs/capturas/` se toman con Chrome real a `deviceScaleFactor: 2` y se convierten a JPEG:

```bash
convert captura.png -resize 390x -quality 84 docs/capturas/movil-390.jpg
```

La barra de privacidad de las capturas se descarta **pulsando su botón «Entendido»**, no con CSS: es el estado que ve
alguien que ya la ha visto una vez. La primera visita la muestra, y la captura no lo esconde.

## Reglas que no se negocian

- Todo el texto en español, y el copy que sobrevenda se corrige (ver `src/content/` y `tests/ui/copy.test.ts`).
- Cámara y micrófono solo tras pulsar un botón, nunca al cargar.
- Nada de terceros: ni analítica, ni cookies, ni fuentes externas, ni CDN.
- Cada límite del capítulo («qué no funciona») está escrito contra lo que hace el código, no contra lo que molaría.
