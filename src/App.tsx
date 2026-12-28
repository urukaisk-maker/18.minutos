import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import SessionTimer from './session/SessionTimer'
import Glossary from './content/Glossary'
import References from './content/References'
import { PROJECT_EXTRA } from './content/projectExtra'
import Modal from './ui/Modal'
import { watchStickyOffset } from './ui/stickyOffset'
import { PrivacyBar, PrivacyDialog } from './ui/Privacy'
import { COVERS, PRIVACY_VERSION, SITE, STORAGE_KEYS } from './site'

/*
 * Las tres demos se cargan en trozos aparte: el capítulo se lee y se navega sin
 * descargar la FFT ni el simulador hasta que hacen falta.
 */
const PulsoLab = lazy(() => import('./pulso/PulsoLab'))
const VozLab = lazy(() => import('./voz/VozLab'))
const JardinLab = lazy(() => import('./jardin/JardinLab'))

function LabFallback() {
  return (
    <div className="lab-skeleton mono tiny" role="status">
      cargando demo…
    </div>
  )
}

const NAV = [
  { id: 'pulso', num: '3.1', label: 'Pulso' },
  { id: 'voz', num: '3.2', label: 'Voz' },
  { id: 'jardin', num: '3.3', label: 'Jardín' },
]

type Cover = { src: string; alt: string; caption: string }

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
  cover: Cover
  children: ReactNode
}

function Project({ id, index, title, accent, tagline, why, start, plan, notes, cover, children }: ProjectProps) {
  const extra = PROJECT_EXTRA[id]
  return (
    <section id={id} className={`project ${accent}`} data-reveal>
      <header className="project-head">
        <div className="project-index mono">{index}</div>
        <div className="project-title">
          <h2>{title}</h2>
          <p className="tagline">{tagline}</p>
          {extra && (
            <p className="terms mono tiny">
              glosario:{' '}
              {extra.terms.map((term, i) => (
                <span key={term.id}>
                  <a href={`#glosario-${term.id}`}>{term.label}</a>
                  {i < extra.terms.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </p>
          )}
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

      <figure className="cover">
        <img src={cover.src} alt={cover.alt} width={2100} height={750} loading="lazy" decoding="async" />
        <figcaption className="mono tiny">
          <span>{cover.caption}</span>
          <span className="dim">imagen generada para este capítulo · CC BY-NC-SA</span>
        </figcaption>
      </figure>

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

      {extra && (
        <div className="reality-grid">
          <div className="reality-block">
            <h3 className="mono tiny">qué no funciona</h3>
            <ul>
              {extra.limits.map((limit) => (
                <li key={limit}>{limit}</li>
              ))}
            </ul>
          </div>
          <div className="reality-block">
            <h3 className="mono tiny">cómo continuar</h3>
            <ul>
              {extra.next.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}

export default function App() {
  const [active, setActive] = useState<string>('')
  const [modal, setModal] = useState<'privacy' | 'promo' | null>(null)
  const [privacyAck, setPrivacyAck] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.privacy) === PRIVACY_VERSION
    } catch {
      return false
    }
  })

  const modalRef = useRef(modal)
  modalRef.current = modal

  const acceptPrivacy = () => {
    setPrivacyAck(true)
    setModal(null)
    try {
      localStorage.setItem(STORAGE_KEYS.privacy, PRIVACY_VERSION)
    } catch {
      /* almacenamiento bloqueado */
    }
  }

  const openPrivacy = () => setModal('privacy')
  const closeModal = () => setModal(null)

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
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in')
            obs.unobserve(e.target)
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    document.querySelectorAll('[data-reveal]').forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [])

  /* La cabecera es sticky y cambia de alto según el ancho: el salto a un ancla
     tiene que usar esa altura, no un valor fijo del CSS. */
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.topbar')
    return watchStickyOffset(header)
  }, [])

  /* Tarjeta del autor: una sola vez por sesión, y solo si ya estás leyendo. */
  useEffect(() => {
    let seen = false
    try {
      seen = sessionStorage.getItem(STORAGE_KEYS.promo) === '1'
    } catch {
      seen = false
    }
    if (seen) return
    const timer = window.setTimeout(() => {
      if (modalRef.current) return
      if (window.scrollY < 600) return
      try {
        sessionStorage.setItem(STORAGE_KEYS.promo, '1')
      } catch {
        /* sin sessionStorage: no insistimos */
      }
      setModal('promo')
    }, 42000)
    return () => window.clearTimeout(timer)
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
          <a className="topbar-by mono" href={SITE.author.site} target="_blank" rel="noopener noreferrer">
            por Urukais Klick
          </a>
          <span className="nav-index mono">cap. 03 / híbridos</span>
          <nav className="nav" aria-label="Proyectos">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} className={active === n.id ? 'active' : ''}>
                <span className="nav-num">{n.num} </span>
                {n.label}
              </a>
            ))}
          </nav>
          <SessionTimer />
        </div>
      </header>

      <main id="top">
        <section className="hero" data-reveal>
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-copy">
            <p className="eyebrow mono">capítulo 03 · híbridos bio-digitales · por Urukais Klick</p>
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
              <li>Reus · {SITE.year}</li>
            </ul>
          </div>
          <figure className="hero-figure">
            <img
              src="/img/hero.jpg"
              alt="Macro de un dedo sobre la cámara de un móvil: la luz roja del pulso y una onda verde recorren la escena."
              width={1024}
              height={1536}
            />
            <figcaption className="hero-figcaption mono">
              <span className="dot live" />
              ppg · 30 hz · local
            </figcaption>
            <span className="hero-figure-credit mono tiny">imagen generada · CC BY-NC-SA</span>
          </figure>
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
          cover={COVERS.pulso}
          tagline="Una app que lee tu ritmo cardíaco y su variabilidad desde la cámara del móvil, sin wearable: pulso, HRV y respiración estimada."
          why="La salud deja de necesitar hardware dedicado."
          start="WebRTC + procesado de señal + un modelo pequeño. Funciona razonablemente bien."
          plan={[
            ['0–4′', 'Tapa la cámara con el dedo y comprueba que la calidad de señal sube.'],
            ['4–12′', 'Ajusta región de interés, filtro pasa-banda y umbral de calidad.'],
            ['12–18′', 'Añade HRV (RMSSD) y una etiqueta de calma / activación / carga alta.'],
          ]}
          notes={[
            'La cámara hace de fotopletismógrafo: la hemoglobina absorbe luz y el volumen sanguíneo modula el brillo que llega al sensor.',
            'Cada fotograma se reduce a 64×48 píxeles; usamos el cociente R/(R+G+B) del centro para cancelar cambios de exposición.',
            'Rejilla a 30 Hz, ventana de 20 s, pasa-banda 0,75–3,4 Hz con biquads RBJ, FFT de 2048 puntos e interpolación parabólica del pico.',
            'El análisis corre en un Web Worker con los arrays como transferibles (zero-copy); si el navegador no lo permite, la misma función se ejecuta en el hilo principal, con el mismo resultado.',
            'La calidad (SQI) es la fracción de energía espectral a ±0,12 Hz del pico. La HRV se calcula sobre los máximos del pulso filtrado.',
            'Respiración y perfusión salen de la misma señal: la tasa respiratoria por arritmia sinusal (RSA) sobre el tacograma de picos, y la perfusión como AC/DC de la señal cruda antes del filtro.',
            'El reloj de 18 minutos arranca cuando pulsas Empezar, y solo entonces cuenta mediciones, perfiles de voz y días de jardín. Las últimas 10 mediciones de pulso se guardan en tu navegador.',
            'Límite honesto: la HRV por cámara es orientativa y sensible al movimiento. La respiración es una estimación por RSA, no una espirometría. No sustituye a un ECG ni a una consulta.',
          ]}
        >
          <Suspense fallback={<LabFallback />}>
            <PulsoLab />
          </Suspense>
        </Project>

        <Project
          id="voz"
          index="3.2"
          title="Voz"
          accent="accent-voz"
          cover={COVERS.voz}
          tagline="Un sintetizador de voz personal que suena a ti: grabas 30 minutos, entrenas un modelo local y desde entonces tus textos se leen con tu voz."
          why="La voz deja de ser un dato biométrico que se alquila."
          start="Piper + Coqui + un fine-tune pequeño en una GPU de segunda mano."
          plan={[
            ['0–4′', 'Graba una toma de 30 s y observa tu tono fundamental y tu brillo.'],
            ['4–12′', 'Instala Piper y genera una frase con una voz base en tu idioma.'],
            ['12–18′', 'Prepara el corpus real: 20–30 min limpios, mono, sin música ni ruido.'],
          ]}
          notes={[
            'El tono se estima por YIN (diferencia acumulada normalizada) sobre 2048 muestras, con diezmado a 24 kHz.',
            'El brillo es el centroide espectral ponderado en magnitud, en Hz. La huella de tono son 24 bins entre 70 y 350 Hz.',
            'El perfil exportable contiene estadísticas, nunca audio: puedes compartirlo sin regalar tu identidad vocal.',
            'Un clon real necesita corpus transcrito, alineación y fine-tune (XTTS v2 o Piper). Inferencia local: una GPU de 8 GB sobra.',
            'La síntesis integrada del navegador solo aproxima tono y velocidad; sirve para comparar prosodia, no para clonar.',
            'Cada perfil completado se apunta en el contador de la sesión y en un historial local de 10 perfiles (solo estadísticas, nunca audio).',
            'El Jardín usa ese perfil para leer su diario con la voz del navegador: velocidad según tu cadencia y tono según tu F0. Aproximación, no clonación.',
          ]}
        >
          <Suspense fallback={<LabFallback />}>
            <VozLab />
          </Suspense>
        </Project>

        <Project
          id="jardin"
          index="3.3"
          title="Jardín"
          accent="accent-jardin"
          cover={COVERS.jardin}
          tagline="Hidroponía doméstica con control local por reglas que responde a tus plantas: riego, luz, nutrientes y un diario visual de crecimiento."
          why="La comida vuelve a ser local y computable."
          start="ESP32 + sensores + una web app de diario. El «asesor» son reglas: puede ser simple al principio."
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
            'El piloto automático corrige el pH en la banda 5,75–6,25 y deja una única traza cada 4 horas simuladas: es una decisión de diseño para que el registro sea legible, no un límite del modelo.',
            'Simulación honesta: 1 día ≈ 43 segundos. La física es plausible, no agronomía certificada.',
            'El cronómetro de 18 minutos suma cada día simulado y cada acción del jardín; el resumen final enseña qué has hecho sin salir de tu navegador.',
            'El botón «Leer con mi voz» toma el último perfil de 3.2 Voz, ajusta rate/pitch y lee las últimas cuatro entradas del diario con la voz del sistema; se cancela al salir.',
          ]}
        >
          <Suspense fallback={<LabFallback />}>
            <JardinLab />
          </Suspense>
        </Project>

        <section className="author" id="autor" data-reveal aria-labelledby="author-title">
          <div className="author-mark" aria-hidden="true">
            UK
          </div>
          <div className="author-copy">
            <span className="mono tiny">quién firma este capítulo</span>
            <h2 id="author-title">Urukais Klick</h2>
            <p>
              Soy <strong>Manuel Casimiro Carrasco</strong>, desarrollador web en {SITE.author.city}. Diseño y
              programo sitios como este: interfaces que se pueden tocar, procesado de señal en el navegador y cero
              dependencias innecesarias. Si algo no funciona en un móvil de verdad, no cuenta.
            </p>
            <div className="author-links mono">
              <a href={SITE.author.site} target="_blank" rel="noopener noreferrer">
                urukais.com ↗
              </a>
              <a href={SITE.author.github} target="_blank" rel="noopener noreferrer">
                github ↗
              </a>
              <a href="/privacidad.html">aviso legal y licencias</a>
            </div>
          </div>
          <div className="author-meta mono tiny dim">
            <span>{SITE.author.city} · {SITE.author.region}</span>
            <span>código {SITE.licenses.code}</span>
            <span>textos {SITE.licenses.content}</span>
            <span>imágenes generadas con IA</span>
            <span>sin cookies · sin analytics</span>
          </div>
        </section>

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

        <Glossary />
        <References />
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <span className="mono tiny dim">18.minutos · capítulo 03 · {SITE.year}</span>
            <p>
              Híbridos bio-digitales, por <strong>Urukais Klick</strong> — {SITE.author.name}, {SITE.author.city}.
            </p>
            <p className="mono tiny dim">
              © {SITE.year} {SITE.author.name}. Código {SITE.licenses.code}; textos e imágenes{' '}
              {SITE.licenses.content}.
            </p>
          </div>
          <div className="footer-notes mono tiny dim">
            <span>cámara y micrófono solo con tu permiso</span>
            <span>sin cookies · sin analytics · sin cuentas</span>
            <span>instalable · funciona sin conexión tras la primera visita</span>
            <span>no es un dispositivo médico</span>
          </div>
          <div className="footer-actions">
            <button className="btn small ghost" onClick={openPrivacy}>
              Privacidad y datos
            </button>
            <a className="btn small ghost" href="#glosario">
              Glosario
            </a>
            <a className="btn small ghost" href="#referencias">
              Referencias
            </a>
            <a className="btn small ghost" href="/privacidad.html">
              Aviso legal
            </a>
            <a className="brand small" href="#top">
              volver arriba ↑
            </a>
          </div>
        </div>
      </footer>

      {!privacyAck && <PrivacyBar onDetails={openPrivacy} onAccept={acceptPrivacy} />}
      {modal === 'privacy' && <PrivacyDialog onClose={closeModal} />}
      <Modal
        open={modal === 'promo'}
        onClose={closeModal}
        dismissOnScroll
        eyebrow="autor · reus · disponible para proyectos"
        title="Esto lo firma Urukais Klick"
      >
        <p className="modal-lead">
          Manuel Casimiro Carrasco, desarrollador web en Reus. Este capítulo —demos incluidas— lo he diseñado y
          programado yo: PPG en el navegador, análisis de voz sin subir audio y un simulador de hidroponía con
          diario persistente.
        </p>
        <ul className="modal-list">
          <li>Sitios a medida, rápidos y sin dependencias de más.</li>
          <li>Prototipos que se pueden probar el mismo día: si no funciona en tu móvil, no vale.</li>
        </ul>
        <div className="modal-actions">
          <a className="btn btn-accent" href={SITE.author.site} target="_blank" rel="noopener noreferrer">
            Ver urukais.com ↗
          </a>
          <button className="btn" onClick={closeModal}>
            Seguir leyendo
          </button>
        </div>
      </Modal>
    </div>
  )
}
