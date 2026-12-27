# 18.minutos · 03 — Híbridos bio-digitales

Sitio editorial de una sola página con tres prototipos **que funcionan de verdad en el navegador**.
Sin backend, sin cuentas y sin telemetría: la cámara, el micrófono y los datos del jardín se quedan
en la pestaña.

| Sección | Qué hace en esta página | Qué falta para el mundo físico |
| --- | --- | --- |
| **3.1 Pulso** | Lee PPG desde la cámara: rejilla a 30 Hz, cociente R/(R+G+B), pasa-banda, FFT, calidad de señal (SQI), BPM y HRV (RMSSD) → nivel de estrés. Incluye señal sintética para probar sin cámara. | Nada: ya mide. La precisión depende de tapar la cámara y de la luz. |
| **3.2 Voz** | Graba 30–45 s, estima tono fundamental con YIN, brillo espectral, rango p10–p90, cadencia y una huella de tono; exporta el perfil estadístico en JSON. | El clon real: 20–30 min de audio limpio + fine-tune (XTTS v2 / Piper) en una GPU local. El navegador solo compara prosodia con su propio TTS. |
| **3.3 Jardín** | Simulador de hidroponía (pH, EC, temperatura, humedad, luz, depósito), asesor de reglas local, registro, diario visual de crecimiento con exportación a CSV. | ESP32 + sonda de pH + sensor de EC publicando por MQTT; el mismo diario, con datos reales. |

## Arrancar

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # dist/
```

La cámara y el micrófono requieren `https://` o `localhost`. En la vista previa embebida puede
hacer falta abrir la página en una pestaña nueva para conceder permisos.

## Estructura

```
src/
  App.tsx              maquetación editorial: hero, capítulo, tres proyectos, cierre
  styles.css           sistema visual (dark, acento por sección, responsive)
  pulso/ppg.ts         resampleo, biquads RBJ, FFT radix-2, detección de picos, SQI, estrés
  pulso/PulsoLab.tsx   captura de cámara, analizador y visualización
  voz/voice.ts         YIN, centroide espectral, perfil de voz exportable
  voz/VozLab.tsx       MediaRecorder + AudioContext + comparación con TTS del navegador
  jardin/sim.ts        modelo de estados, acciones, asesor por reglas, diario
  jardin/Plant.tsx     planta procedural en SVG (crecimiento + salud)
  jardin/JardinLab.tsx panel de control, sensores, registro y diario persistente
```

## Desplegar

El proyecto es un sitio estático de Vite. En Vercel basta con importar el repositorio:
framework **Vite**, build `npm run build`, salida `dist` (también está en `vercel.json`).

## Límites honestos

- La HRV medida con la cámara es orientativa; no sustituye a un ECG.
- El simulador del jardín usa física plausible, no agronomía certificada (1 día ≈ 43 s).
- La “IA” del jardín son reglas priorizadas sobre bandas agronómicas; el siguiente paso es un
  modelo pequeño sobre la serie histórica.
