/** Contenido editorial por demo: qué falla y por dónde seguir. */

export type ProjectExtra = {
  terms: Array<{ id: string; label: string }>
  limits: string[]
  next: string[]
}

export const PROJECT_EXTRA: Record<string, ProjectExtra> = {
  pulso: {
    terms: [
      { id: 'ppg', label: 'PPG' },
      { id: 'sqi', label: 'SQI' },
      { id: 'hrv', label: 'HRV' },
      { id: 'rsa', label: 'RSA' },
    ],
    limits: [
      'Depende de tapar la cámara y de la luz: con movimiento o poca luz, el SQI baja y el número deja de ser fiable.',
      'En piel oscura o con uñas pintadas la señal pulsátil es más débil; el cociente R/(R+G+B) ayuda, no hace magia.',
      'La HRV medida con la cámara no es un ECG: sirve para comparar dentro de la misma sesión, no para diagnosticar.',
      'La respiración por RSA necesita 40 s o más de señal; por debajo se marca «inestable» a propósito.',
    ],
    next: [
      'Conectar un pulsómetro BLE real y comparar su curva con la de la cámara, latido a latido.',
      'Medir antes y después de ejercicio, y exportar las sesiones a CSV para ver la recuperación.',
      'Probar en un móvil de 2018 con el worker activo y medir el jank del hilo principal.',
    ],
  },
  voz: {
    terms: [
      { id: 'yin', label: 'YIN' },
      { id: 'f0', label: 'F0' },
      { id: 'centroide', label: 'centroide espectral' },
    ],
    limits: [
      'La síntesis del navegador no clona tu voz: ajusta tono y velocidad, nada más. Un clon real necesita 20–30 min de audio limpio y un fine-tune.',
      'El micrófono del portátil comprime y filtra: el perfil cambia con el dispositivo, así que compara tomas del mismo micro.',
      'La detección de tono falla con ruido de fondo, voz susurrada o varias personas hablando a la vez.',
      'La huella de 24 bins es una foto gruesa: sirve para ver el rango, no para identificar a nadie.',
    ],
    next: [
      'Instalar Piper en local y leer el diario con un modelo entrenado con tu propio corpus.',
      'Grabar 20–30 min con guion y transcribir para el fine-tune de XTTS v2.',
      'Comparar el perfil entre dos tomas separadas por semanas para ver la deriva del micrófono.',
    ],
  },
  jardin: {
    terms: [
      { id: 'ec', label: 'EC' },
      { id: 'ph', label: 'pH' },
    ],
    limits: [
      'No es agronomía certificada: el modelo es plausible, no un cultivo real.',
      'Los sensores baratos de pH derivan y necesitan calibración; aquí directamente no hay sensor.',
      'Las plantas se mueren: el simulador no captura hongos, plagas ni podredumbre radicular.',
      '1 día ≈ 43 s: los tiempos no son los de un cultivo de verdad, solo una forma de ver el ciclo.',
    ],
    next: [
      'ESP32 con sonda de pH y EC publicando por MQTT: el mismo diario, con datos reales.',
      'Cerrar el bucle: dosificar pH con una bomba peristáltica y límites de seguridad.',
      'Entrenar un modelo pequeño con la serie histórica y compararlo con las reglas actuales.',
    ],
  },
}
