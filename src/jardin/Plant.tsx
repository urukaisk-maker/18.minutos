type Props = {
  growth: number
  health: number
  compact?: boolean
}

/** Planta procedural: crece con `growth` (0–100) y se apaga con `health` (0–100). */
export default function Plant({ growth, health, compact = false }: Props) {
  const g = Math.min(1, Math.max(0, growth / 100))
  const h = Math.min(1, Math.max(0, health / 100))
  const stemH = 16 + g * 108
  const top = 188 - stemH
  const pairs = 1 + Math.floor(g * 5)
  const leafLen = 14 + g * 26
  const hue = 96 - (1 - h) * 42
  const sat = 58 + h * 18
  const light = 40 + h * 16
  const leafColor = `hsl(${hue} ${sat}% ${light}%)`
  const leafColor2 = `hsl(${hue + 14} ${sat}% ${light + 10}%)`
  const fruit = g > 0.72

  const leaves = Array.from({ length: pairs * 2 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1
    const idx = Math.floor(i / 2)
    const y = 188 - stemH * (0.24 + (0.62 * idx) / Math.max(1, pairs - 1 || 1))
    const wobble = Math.sin(i * 1.7) * 8
    const rot = side * (18 + (i * 13) % 22) + wobble
    const len = leafLen * (0.72 + 0.35 * Math.sin(i * 2.1 + 1))
    return { side, y, rot, len, i }
  })

  return (
    <svg
      viewBox="0 0 220 250"
      className={`plant ${compact ? 'plant-compact' : ''}`}
      role="img"
      aria-label={`Planta en crecimiento ${Math.round(growth)}%, salud ${Math.round(health)}%`}
    >
      <defs>
        <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(85, 230, 208, 0.26)" />
          <stop offset="100%" stopColor="rgba(85, 230, 208, 0.04)" />
        </linearGradient>
        <linearGradient id="cubeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d8c7a0" />
          <stop offset="100%" stopColor="#a89370" />
        </linearGradient>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(182, 243, 106, 0.22)" />
          <stop offset="100%" stopColor="rgba(182, 243, 106, 0)" />
        </radialGradient>
      </defs>

      <circle cx="110" cy="120" r="92" fill="url(#halo)" />

      {/* canal de agua */}
      <rect x="14" y="196" width="192" height="44" rx="10" fill="url(#waterGrad)" />
      <line x1="14" y1="196" x2="206" y2="196" stroke="rgba(85,230,208,0.45)" strokeWidth="1" />
      <g stroke="rgba(85,230,208,0.18)" strokeWidth="1">
        <line x1="22" y1="212" x2="198" y2="212" />
        <line x1="22" y1="228" x2="198" y2="228" />
      </g>

      {/* raíces */}
      <g stroke="rgba(232, 242, 236, 0.5)" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d={`M96 210 C ${92 + Math.sin(g * 6) * 6} 218, 88 226, 84 ${230 + g * 4}`} />
        <path d={`M110 210 C 108 220, 114 226, 112 ${234 + g * 5}`} />
        <path d={`M124 210 C ${130 + Math.cos(g * 5) * 6} 218, 132 226, 136 ${230 + g * 3}`} />
      </g>

      <g className="plant-sway" style={{ transformOrigin: '110px 192px' }}>
        {/* tallo */}
        <path
          d={`M110 192 C ${110 - 6 * g} ${192 - stemH * 0.4}, ${110 + 7 * g} ${192 - stemH * 0.7}, 110 ${top}`}
          stroke={leafColor}
          strokeWidth={2.4 + g * 1.6}
          fill="none"
          strokeLinecap="round"
        />
        {leaves.map(({ side, y, rot, len, i }) => (
          <g key={i} transform={`translate(110 ${y}) rotate(${rot})`}>
            <path
              d={`M0 0 C ${side * len * 0.35} ${-len * 0.5}, ${side * len * 0.85} ${-len * 0.28}, ${side * len} 0 C ${side * len * 0.8} ${len * 0.36}, ${side * len * 0.3} ${len * 0.3}, 0 0 Z`}
              fill={i % 3 === 0 ? leafColor2 : leafColor}
              opacity={0.92}
            />
            <line x1="0" y1="0" x2={side * len * 0.9} y2={-len * 0.05} stroke="rgba(10,25,15,0.25)" strokeWidth="0.8" />
          </g>
        ))}
        {fruit && (
          <g>
            <circle cx="120" cy={top + 24} r={5 + g * 2} fill="#ff8b5e" opacity="0.9" />
            <circle cx="99" cy={top + 42} r={4 + g * 2} fill="#ffb347" opacity="0.85" />
            <circle cx="118" cy={top + 58} r={3.4 + g * 1.6} fill="#ff7a6b" opacity="0.8" />
          </g>
        )}
      </g>

      {/* cubo de lana de roca */}
      <rect x="84" y="182" width="52" height="24" rx="5" fill="url(#cubeGrad)" />
      <g stroke="rgba(90,74,50,0.35)" strokeWidth="0.7">
        <line x1="88" y1="188" x2="132" y2="188" />
        <line x1="88" y1="194" x2="132" y2="194" />
        <line x1="88" y1="200" x2="132" y2="200" />
      </g>
    </svg>
  )
}
