import { MAX_CORACOES } from '../../features/progress/hearts'

export function Coracoes({ n, tamanho = '1.1rem' }: { n: number; tamanho?: string }) {
  return (
    <span className="hearts" role="img" aria-label={`${n} de ${MAX_CORACOES} corações`} style={{ fontSize: tamanho }}>
      {Array.from({ length: MAX_CORACOES }, (_, i) => (i < n ? '❤️' : '🤍')).map((c, i) => (
        <span key={i}>{c}</span>
      ))}
    </span>
  )
}

export function formatarTempo(ms: number): string {
  const s = Math.ceil(ms / 1000)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}
