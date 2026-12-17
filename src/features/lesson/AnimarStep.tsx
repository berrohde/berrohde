import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../board/Board'
import { Fala } from '../characters/Fala'
import { sons } from '../audio/sons'
import type { Seta, Destaque, Expressao } from '../content/schema'
import type { ProfessorId } from '../characters/characters'
import { FALA } from '../audio/falas'

interface Props {
  fen: string
  lances: string[]
  texto?: string | undefined
  expressao?: Expressao | undefined
  professor: ProfessorId
  setas?: Seta[] | undefined
  casas?: Destaque[] | undefined
  orientacao?: 'brancas' | 'pretas' | undefined
  aoContinuar: () => void
}

/** Toca os lances (SAN) um por um. */
export function AnimarStep({ fen, lances, texto, expressao, professor, setas, casas, orientacao, aoContinuar }: Props) {
  const [atual, setAtual] = useState(fen)
  const [feitos, setFeitos] = useState(0)
  const [rodada, setRodada] = useState(0)
  const [ultimo, setUltimo] = useState<{ de: string; para: string } | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    const c = new Chess(fen)
    setAtual(fen)
    setFeitos(0)
    setUltimo(null)
    lances.forEach((san, i) => {
      timers.current.push(
        setTimeout(
          () => {
            try {
              const m = c.move(san)
              setAtual(c.fen())
              setUltimo({ de: m.from, para: m.to })
              setFeitos(i + 1)
              sons.lance()
            } catch {
              /* validado antes; ignora */
            }
          },
          900 + i * 1000,
        ),
      )
    })
    return () => timers.current.forEach(clearTimeout)
  }, [fen, lances, rodada])

  const fim = feitos >= lances.length
  const vez = orientacao ?? (fen.split(' ')[1] === 'b' ? 'pretas' : 'brancas')

  return (
    <div className="stage">
      <Fala professor={professor} expressao={expressao ?? 'neutro'} texto={texto ?? FALA.animarPadrao} />
      <Board fen={atual} orientacao={vez} setas={fim ? setas : undefined} casas={fim ? casas : undefined} ultimoLance={ultimo} />
      <div className="row" style={{ justifyContent: 'center' }}>
        <span className="sidebadge" aria-live="polite">
          Lance {feitos} de {lances.length}
        </span>
        <button className="btn ghost small" onClick={() => setRodada((r) => r + 1)} aria-label="Ver de novo">
          ↻ Ver de novo
        </button>
      </div>
      <div className="footer" style={{ position: 'static', background: 'none', padding: '4px 0 0' }}>
        <button className="btn block" onClick={aoContinuar}>
          {fim ? 'Continuar' : 'Pular'}
        </button>
      </div>
    </div>
  )
}
