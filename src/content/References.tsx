/** Referencias por demo. Enlaces a DOI o repositorio, siempre ajenos y en pestaña nueva. */

type Ref = { id: string; text: string; href?: string }

const GROUPS: Array<{ title: string; refs: Ref[] }> = [
  {
    title: '3.1 · Pulso',
    refs: [
      {
        id: 'verkruysse',
        text: 'Verkruysse, W., Svaasand, L.O., Nelson, J.S. (2008). «Remote plethysmographic imaging using ambient light». Optics Express 16(26), 21434–21445.',
        href: 'https://doi.org/10.1364/OE.16.021434',
      },
      {
        id: 'haan',
        text: 'de Haan, G., Jeanne, V. (2013). «Robust pulse rate from chrominance-based rPPG». IEEE Transactions on Biomedical Engineering 60(10), 2878–2886.',
        href: 'https://doi.org/10.1109/TBME.2013.2266196',
      },
      {
        id: 'taskforce',
        text: 'Task Force of the European Society of Cardiology and the North American Society of Pacing and Electrophysiology (1996). «Heart rate variability: standards of measurement, physiological interpretation and clinical use». Circulation 93(5), 1043–1065.',
        href: 'https://doi.org/10.1161/01.CIR.93.5.1043',
      },
      {
        id: 'thayer',
        text: 'Thayer, J.F., Åhs, F., Fredrikson, M., Sollers, J.J., Wager, T.D. (2012). «A meta-analysis of heart rate variability and neuroimaging studies: implications for heart rate variability as a marker of stress and health». Neuroscience & Biobehavioral Reviews 36(2), 747–756.',
        href: 'https://doi.org/10.1016/j.neubiorev.2011.11.009',
      },
      {
        id: 'allen',
        text: 'Allen, J. (2007). «Photoplethysmography and its application in clinical physiological measurement». Physiological Measurement 28(3), R1–R39.',
        href: 'https://doi.org/10.1088/0967-3334/28/3/R01',
      },
    ],
  },
  {
    title: '3.2 · Voz',
    refs: [
      {
        id: 'yin',
        text: 'de Cheveigné, A., Kawahara, H. (2002). «YIN, a fundamental frequency estimator for speech and music». Journal of the Acoustical Society of America 111(4), 1917–1930.',
      },
      {
        id: 'xtts',
        text: 'Casanova, E. et al. (2024). «XTTS: a Massively Multilingual Zero-Shot Text-to-Speech Model». Interspeech 2024; preprint arXiv:2406.04904.',
        href: 'https://arxiv.org/abs/2406.04904',
      },
      {
        id: 'piper',
        text: 'Rhasspy. Piper: sintetizador neuronal local, licencia MIT. Repositorio del proyecto.',
        href: 'https://github.com/rhasspy/piper',
      },
      {
        id: 'xvectors',
        text: 'Snyder, D., Garcia-Romero, D., Sell, G., Povey, D., Khudanpur, S. (2018). «X-Vectors: Robust DNN Embeddings for Speaker Recognition». ICASSP 2018.',
      },
    ],
  },
  {
    title: '3.3 · Jardín',
    refs: [
      {
        id: 'fao',
        text: 'FAO (2013). Good agricultural practices for greenhouse vegetable crops: principles for Mediterranean climate areas. FAO Plant Production and Protection Paper 217, Roma. ISBN 978-92-5-107649-1.',
        href: 'https://www.fao.org/3/i3284e/i3284e.pdf',
      },
      {
        id: 'sonneveld',
        text: 'Sonneveld, C., Voogt, W. (2009). Plant Nutrition of Greenhouse Crops. Springer.',
        href: 'https://doi.org/10.1007/978-90-481-2532-6',
      },
      {
        id: 'savvas',
        text: 'Savvas, D., Gruda, N. (2018). «Application of soilless culture technologies in the modern greenhouse industry — a review». European Journal of Horticultural Science 83(5), 280–293.',
        href: 'https://doi.org/10.17660/eJHS.2018/83.5.2',
      },
      {
        id: 'resh',
        text: 'Resh, H.M. (2012). Hydroponic Food Production (7.ª ed.). CRC Press.',
      },
    ],
  },
]

export default function References() {
  return (
    <section id="referencias" className="annex" data-reveal>
      <header className="annex-head">
        <span className="mono tiny">anexo · referencias</span>
        <h2>De dónde sale esto</h2>
        <p className="annex-lead">
          Lo que el capítulo implementa está en estos trabajos. Los enlaces abren el DOI o el repositorio original.
        </p>
      </header>

      <div className="ref-groups">
        {GROUPS.map((group) => (
          <div key={group.title} className="ref-group">
            <h3 className="mono tiny">{group.title}</h3>
            <ol className="ref-list">
              {group.refs.map((ref) => (
                <li key={ref.id}>
                  <span>{ref.text}</span>{' '}
                  {ref.href && (
                    <a href={ref.href} target="_blank" rel="noopener noreferrer">
                      abrir ↗
                    </a>
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  )
}
