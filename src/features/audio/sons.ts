/** Sons simples gerados com Web Audio (sem arquivos). */
let ctx: AudioContext | null = null
let ativo = true

export const definirSomAtivo = (v: boolean) => {
  ativo = v
}

function contexto(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  ctx ??= new Ctor()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tom(freq: number, inicio: number, dur: number, tipo: OscillatorType = 'sine', vol = 0.14) {
  const c = contexto()
  if (!c) return
  const t0 = c.currentTime + inicio
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = tipo
  osc.frequency.setValueAtTime(freq, t0)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

export const sons = {
  acerto() {
    if (!ativo) return
    tom(660, 0, 0.12, 'triangle')
    tom(880, 0.09, 0.2, 'triangle')
  },
  erro() {
    if (!ativo) return
    tom(220, 0, 0.18, 'sawtooth', 0.09)
    tom(165, 0.14, 0.26, 'sawtooth', 0.09)
  },
  lance() {
    if (!ativo) return
    tom(300, 0, 0.05, 'square', 0.05)
  },
  conclusao() {
    if (!ativo) return
    ;[523, 659, 784, 1047].forEach((f, i) => tom(f, i * 0.11, 0.25, 'triangle'))
  },
  clique() {
    if (!ativo) return
    tom(520, 0, 0.04, 'sine', 0.06)
  },
}
