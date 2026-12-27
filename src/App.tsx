import { useEffect, useState, type ReactNode } from 'react'
import PulsoLab from './pulso/PulsoLab'
import VozLab from './voz/VozLab'
import JardinLab from './jardin/JardinLab'

const NAV = [
  { id: 'pulso', label: '3.1 Pulso' },
  { id: 'voz', label: '3.2 Voz' },
  { id: 'jardin', label: '3.3 Jardín' },
]

type ProjectProps = {
  id: string
  index: string
  title: string
  accent: string
  tagline: string
  why: string
  start: string
  plan: [string, string][]
  notes: string[]
  children: ReactNode
}

function Project({ id, index, title, accent, tagline, why, start, plan, notes, children }: ProjectProps) {
  return (
    <section id={id} className={`project ${accent}`} data-reveal>
      <header className="project-head">
        <div className="project-index mono">{index}</div>
        <div className="project-title">
          <h2>{title}</h2>
          <p className="tagline">{tagline}</p>
        </div>
        <div className="project-meta">
          <div className="meta-block">
            <span className="mono tiny">por qué siglo 3000</span>
            <p>{why}</p>
          </div>
          <div className="meta-block">
            <span className="mono tiny">empezar hoy</span>
            <p>{start}</p>
          </div>
        </div>
      </header>

      {children}

      <div className="project-notes">
        <div className="plan18">
          <h3 className="mono tiny">tus primeros 18 minutos</h3>
          <ol>
            {plan.map(([time, text]) => (
              <li key={time}>
                <span className="mono time">{time}</span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
        <details className="design-note">
          <summary className="mono">cómo está hecho</summary>
          <ul>
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </details>
      </div>
    </section>
  )
}

export default function App() {
  const [active, setActive] = useState<string>('')

  useEffect(() => {
    const els = NAV.map((n) => document.getElementById(n.id)).filter((el): el is HTMLElement => Boolean(el))
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    els.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) {
          e.target.classList.add('in')
          obs.unobserve(e.target)
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    document.querySelectorAll('[data-reveal]').forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [])

  return (
    <div className="app">
      <div className="grain" aria-hidden="true" />

      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#top" aria-label="18.minutos, ir arriba">
            <svg viewBox="0 0 32 24" aria-hidden="true">
              <path d="M2 13h6l3-8 4 16 4-12 3 6h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>18.minutos</span>
          </a>
          <span className="nav-index mono">cap. 03 / híbridos</span>
          <nav className="nav" aria-label="Proyectos">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} className={active === n.id ? 'active' : ''}>
                {n.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="hero" data-reveal>
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-copy">
            <p className="eyebrow mono">capítulo 03 · híbridos bio-digitales</p>
            <h1>
              Híbridos <em>bio-digitales</em>
            </h1>
            <p className="lead">
              Tres prototipos donde el cuerpo, la voz y la comida dejan de depender de un servidor ajeno.
              Están vivos en esta página: la cámara mide tu pulso, el micrófono mide tu timbre y un invernadero
              simulado aprende de sus plantas. Sin cuentas. Sin cloud. Sin wearables.
            </p>
            <div className="hero-actions">
              <a className="btn btn-accent" href="#pulso">Probar Pulso</a>
              <a className="btn" href="#jardin">Entrar al Jardín</a>
            </div>
            <ul className="hero-meta mono">
              <li>3 prototipos</li>
              <li>0 servidores</li>
              <li>100% en tu navegador</li>
              <li>18 min para empezar</li>
            </ul>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-a" />
            <div className="orbit orbit-b" />
            <svg viewBox="0 0 460 200" className="ecg">
              <path
                d="M0 120 H90 l14 -6 10 -52 16 104 14 -78 12 32 h28 l12 -10 14 10 h30 l10 -70 14 138 12 -68 h34 l12 -24 12 24 h60 l12 -8 14 8 H460"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            <span className="hero-tag mono">ppg · f0 · ec</span>
          </div>
        </section>

        <div className="protocol" data-reveal>
          <div className="protocol-item">
            <span className="mono tiny">01 · sensor</span>
            <p>La cámara y el micro ya son hardware médico. Solo faltaba el software.</p>
          </div>
          <div className="protocol-item">
            <span className="mono tiny">02 · cómputo</span>
            <p>La señal se procesa aquí. Nada viaja: ni el vídeo, ni el audio, ni tu ritmo.</p>
          </div>
          <div className="protocol-item">
            <span className="mono tiny">03 · escala</span>
            <p>Lo que hoy es una demo de 18 minutos, mañana es infraestructura doméstica.</p>
          </div>
        </div>

        <div className="chapter-head" data-reveal>
          <span className="chapter-num mono">03</span>
          <div>
            <h2>El cuerpo como interfaz</h2>
            <p>
              Los tres proyectos comparten una intuición: el hardware dedicado es una prótesis del siglo XX.
              Si el sensor ya está en tu bolsillo, lo único que hace falta es una capa de software que
              sepa leerlo sin pedir permiso a nadie.
            </p>
          </div>
        </div>

        <Project
          id="pulso"
          index="3.1"
          title="Pulso"
          accent="accent-pulso"
          tagline="Una app que lee tu ritmo cardíaco desde la cámara del móvil y te dice tu nivel de estrés en tiempo real, sin wearable."
          why="La salud deja de necesitar hardware dedicado."
          start="WebRTC + procesado de señal + un modelo pequeño. Funciona razonablemente bien."
          plan={[
            ['0–4′', 'Tapa la cámara con el dedo y comprueba que la calidad de señal sube.'],
            ['4–12′', 'Ajusta región de interés, filtro pasa-banda y umbral de calidad.'],
            ['12–18′', 'Añade HRV (RMSSD) y una etiqueta de calma / activación / tensión.'],
          ]}
          notes={[
            'La cámara hace de fotopletismógrafo: la hemoglobina absorbe luz y el volumen sanguíneo modula el brillo que llega al sensor.',
            'Cada fotograma se reduce a 64×48 píxeles; usamos el cociente R/(R+G+B) del centro para cancelar cambios de exposición.',
            'Rejilla a 30 Hz, ventana de 20 s, pasa-banda 0,75–3,4 Hz con biquads RBJ, FFT de 2048 puntos e interpolación parabólica del pico.',
            'La calidad (SQI) es la fracción de energía espectral a ±0,12 Hz del pico. La HRV se calcula sobre los máximos del pulso filtrado.',
            'Límite honesto: la HRV por cámara es orientativa y sensible al movimiento. No sustituye a un ECG ni a una consulta.',
          ]}
        >
          <PulsoLab />
        </Project>

        <Project
          id="voz"
          index="3.2"
          title="Voz"
          accent="accent-voz"
          tagline="Un sintetizador de voz personal que suena a ti: grabas 30 minutos, entrenas un modelo local y desde entonces tus textos se leen con tu voz."
          why="La voz deja de ser un dato biométrico que se alquila."
          start="Piper + Coqui + un fine-tune pequeño en una GPU de segunda mano."
          plan={[
            ['0–4′', 'Graba una toma de 30 s y observa tu tono fundamental y tu brillo.'],
            ['4–12′', 'Instala Piper y genera una frase con una voz base en tu idioma.'],
            ['12–18′', 'Prepara el corpus real: 20–30 min limpios, mono, sin música ni ruido.'],
          ]}
          notes={[
            'El tono se estima por autocorrelación normalizada sobre 2048 muestras a 48 kHz, con rechazo de octava y umbral de correlación 0,32.',
            'El brillo es el centroide espectral ponderado en magnitud, en Hz. La huella de tono son 24 bins entre 70 y 350 Hz.',
            'El perfil exportable contiene estadísticas, nunca audio: puedes compartirlo sin regalar tu identidad vocal.',
            'Un clon real necesita corpus transcrito, alineación y fine-tune (XTTS v2 o Piper). Inferencia local: una GPU de 8 GB sobra.',
            'La síntesis integrada del navegador solo aproxima tono y velocidad; sirve para comparar prosodia, no para clonar.',
          ]}
        >
          <VozLab />
        </Project>

        <Project
          id="jardin"
          index="3.3"
          title="Jardín"
          accent="accent-jardin"
          tagline="Hidroponía doméstica controlada por IA local que aprende de tus plantas: riego, luz, nutrientes y un diario visual de crecimiento."
          why="La comida vuelve a ser local y computable."
          start="ESP32 + sensores + una web app de diario. La parte de «IA» puede ser simple al principio."
          plan={[
            ['0–4′', 'Acelera el reloj, rompe el pH y mira cómo responde el asesor local.'],
            ['4–12′', 'Define tus bandas reales: pH 5,5–6,5, EC 1,2–2,4, agua 18–24 °C.'],
            ['12–18′', 'Conecta un ESP32 con pH y EC por I²C; publica por MQTT y firma el diario.'],
          ]}
          notes={[
            'Modelo de espacio de estados: pH, EC, temperatura, humedad, luz y depósito evolucionan cada 30 min con arrastre hacia su banda.',
            'La salud cae con la desviación acumulada; el crecimiento es proporcional a la salud. La etapa se deduce del crecimiento.',
            'El asesor es deliberadamente simple: reglas priorizadas sobre bandas agronómicas. En producción, un modelo pequeño sobre la serie histórica.',
            'El diario se guarda en localStorage y se exporta a CSV. El siguiente paso físico: ESP32 + sonda de pH analógica + sensor EC.',
            'Simulación honesta: 1 día ≈ 43 segundos. La física es plausible, no agronomía certificada.',
          ]}
        >
          <JardinLab />
        </Project>

        <section className="closing" data-reveal>
          <h2>
            La máquina deja de <em>observarte</em> y empieza a <em>escucharte</em>.
          </h2>
          <p>
            Los tres prototipos caben en un móvil de 2019 y en una tarde. Ninguno envía un byte.
            Ese es el mínimo viable del siglo 3000: soberanía sobre la propia señal.
          </p>
          <div className="closing-meta mono">
            <span>siguiente capítulo</span>
            <span>04 · infraestructuras afectivas</span>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            <span className="mono tiny dim">18.minutos · capítulo 03</span>
            <p>Híbridos bio-digitales. Tres demos, cero servidores.</p>
          </div>
          <div className="footer-notes mono tiny dim">
            <span>cámara y micrófono se usan solo con tu permiso</span>
            <span>sin analytics · sin cookies · sin cuentas</span>
            <span>no es un dispositivo médico</span>
          </div>
          <a className="brand small" href="#top">
            <span>volver arriba ↑</span>
          </a>
        </div>
      </footer>
    </div>
  )
}
