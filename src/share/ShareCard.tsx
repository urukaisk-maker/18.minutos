import { useEffect, useRef, useState } from 'react'
import Modal from '../ui/Modal'
import { cardAlt, cardFileName, renderCard, type CardInput } from './card'

type Props = {
  /** Se calcula al pulsar: así la onda se toma de la señal del momento. */
  makeInput: () => CardInput | null
  disabled?: boolean
  disabledHint?: string
  label?: string
}

type Ready = { url: string; alt: string; fileName: string; blob: Blob }

export default function ShareCard({
  makeInput,
  disabled = false,
  disabledHint,
  label = 'Crear tarjeta PNG',
}: Props) {
  const [busy, setBusy] = useState(false)
  const [card, setCard] = useState<Ready | null>(null)
  const urlRef = useRef<string | null>(null)

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    },
    [],
  )

  const close = () => {
    setCard(null)
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }

  const generate = async () => {
    if (disabled || busy) return
    const input = makeInput()
    if (!input) return
    setBusy(true)
    try {
      const blob = await renderCard(input)
      if (!blob) return
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      const url = URL.createObjectURL(blob)
      urlRef.current = url
      setCard({ url, alt: cardAlt(input), fileName: cardFileName(input.kind), blob })
    } finally {
      setBusy(false)
    }
  }

  const canShare =
    card !== null &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [new File([card.blob], card.fileName, { type: 'image/png' })] })

  const share = () => {
    if (!card) return
    const files = [new File([card.blob], card.fileName, { type: 'image/png' })]
    navigator.share?.({ files, title: '18.minutos · capítulo 03' }).catch(() => undefined)
  }

  return (
    <>
      <button
        type="button"
        className="btn small ghost share-card-trigger"
        onClick={generate}
        disabled={disabled || busy}
        title={disabled ? disabledHint : 'Se dibuja en tu navegador, sin subirlo a ningún sitio'}
      >
        {busy ? 'Creando…' : label}
      </button>

      <Modal
        open={card !== null}
        onClose={close}
        eyebrow="tarjeta · png · generada en tu navegador"
        title="Tu tarjeta, lista para compartir"
      >
        {card && (
          <>
            <img className="card-preview" src={card.url} alt={card.alt} />
            <div className="modal-actions">
              <a className="btn btn-accent" href={card.url} download={card.fileName}>
                Descargar PNG
              </a>
              {canShare && (
                <button className="btn" onClick={share}>
                  Compartir
                </button>
              )}
              <button className="btn ghost" onClick={close}>
                Cerrar
              </button>
            </div>
            <p className="modal-note">
              {card.fileName} · 1200×630 · la imagen se ha dibujado en un canvas local. No hay servidor, ni cuenta, ni
              subida: si la compartes, sale de tu dispositivo.
            </p>
          </>
        )}
      </Modal>
    </>
  )
}
