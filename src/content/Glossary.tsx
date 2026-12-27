import { useEffect } from 'react'

/** Glosario del capítulo: una frase por término, desplegable. */

const TERMS: Array<{ id: string; term: string; text: string }> = [
  {
    id: 'ppg',
    term: 'PPG',
    text: 'Fotopletismografía: luz que atraviesa o rebota en el dedo, cuya absorción cambia con el volumen de sangre en cada latido.',
  },
  {
    id: 'rppg',
    term: 'rPPG',
    text: 'PPG remota, sin contacto: la misma idea pero con una cámara que mira la piel en lugar de un sensor contra ella.',
  },
  {
    id: 'sqi',
    term: 'SQI',
    text: 'Calidad de la señal: fracción de energía espectral concentrada alrededor del pico cardiaco, de 0 a 100 %.',
  },
  {
    id: 'hrv',
    term: 'HRV',
    text: 'Variabilidad de la frecuencia cardiaca: cuánto cambia el intervalo entre latidos consecutivos.',
  },
  {
    id: 'rmssd',
    term: 'RMSSD',
    text: 'Raíz de la media de las diferencias al cuadrado entre intervalos sucesivos; resume la variabilidad a corto plazo.',
  },
  {
    id: 'rsa',
    term: 'RSA',
    text: 'Arritmia sinusal respiratoria: el pulso se acelera al inspirar y se frena al espirar, y de ahí se estima la respiración.',
  },
  {
    id: 'perfusion',
    term: 'perfusión relativa (AC/DC)',
    text: 'Componente pulsátil dividida por la componente continua de la señal cruda; es un ratio relativo, no el índice de perfusión clínico.',
  },
  {
    id: 'fft',
    term: 'FFT',
    text: 'Transformada rápida de Fourier: pasa una señal del dominio del tiempo al de la frecuencia para encontrar el pico cardiaco.',
  },
  {
    id: 'yin',
    term: 'YIN',
    text: 'Estimador de tono por diferencia acumulada normalizada: busca el desfase que mejor repite la onda de voz.',
  },
  {
    id: 'f0',
    term: 'F0',
    text: 'Frecuencia fundamental de la voz: lo que vibra la garganta, típicamente entre 85 y 180 Hz al hablar.',
  },
  {
    id: 'centroide',
    term: 'centroide espectral',
    text: 'Centro de gravedad del espectro ponderado por magnitud; en la práctica, el «brillo» de la voz en hercios.',
  },
  {
    id: 'ec',
    term: 'EC',
    text: 'Conductividad eléctrica de la solución nutritiva, en mS/cm: aproxima cuántos sales disueltas hay.',
  },
  {
    id: 'ph',
    term: 'pH',
    text: 'Acidez de la solución; en hidroponía se mueve entre 5,5 y 6,5 para que las raíces absorban nutrientes.',
  },
]

export default function Glossary() {
  /* Si llegas con #glosario-ppg, el término se abre solo. */
  useEffect(() => {
    const openTarget = () => {
      const hash = window.location.hash
      if (!hash.startsWith('#glosario-')) return
      const el = document.querySelector<HTMLDetailsElement>(hash)
      if (el) el.open = true
    }
    openTarget()
    window.addEventListener('hashchange', openTarget)
    return () => window.removeEventListener('hashchange', openTarget)
  }, [])

  return (
    <section id="glosario" className="annex" data-reveal>
      <header className="annex-head">
        <span className="mono tiny">anexo · glosario</span>
        <h2>Las palabras que usamos</h2>
        <p className="annex-lead">
          Una frase por término, sin fórmulas. Si algo no queda claro, es un fallo del texto, no tuyo.
        </p>
      </header>

      <div className="glossary-grid">
        {TERMS.map((item) => (
          <details key={item.id} id={`glosario-${item.id}`} className="glossary-item">
            <summary>{item.term}</summary>
            <p>{item.text}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
