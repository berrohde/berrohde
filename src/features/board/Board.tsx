import { useMemo, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { Chess, type Square } from 'chess.js'
import type { Destaque, Seta } from '../content/schema'

const COR_SETA: Record<string, string> = { verde: '#25864dcc', vermelho: '#c93a3acc', azul: '#2a72bdcc', amarelo: '#f2a93bdd' }
const COR_CASA: Record<string, string> = { verde: 'rgba(37,134,77,.55)', vermelho: 'rgba(201,58,58,.55)', azul: 'rgba(42,114,189,.5)', amarelo: 'rgba(242,169,59,.6)' }

interface Props {
  fen: string
  orientacao?: 'brancas' | 'pretas'
  /** Quando definido, o tabuleiro aceita lances (arrastar ou tocar) e chama isto com o lance em UCI. Devolve true se o lance foi aceito. */
  aoJogar?: (uci: string) => boolean
  setas?: Seta[]
  casas?: Destaque[]
  tremer?: boolean
  /** Casas extras (ex.: último lance). */
  ultimoLance?: { de: string; para: string } | null
}

export function Board({ fen, orientacao = 'brancas', aoJogar, setas, casas, tremer, ultimoLance }: Props) {
  const [selecionada, setSelecionada] = useState<Square | null>(null)

  const jogo = useMemo(() => {
    try {
      return new Chess(fen)
    } catch {
      return null
    }
  }, [fen])

  const estilos = useMemo(() => {
    const e: Record<string, React.CSSProperties> = {}
    if (ultimoLance) {
      e[ultimoLance.de] = { background: 'rgba(242,169,59,.35)' }
      e[ultimoLance.para] = { background: 'rgba(242,169,59,.5)' }
    }
    for (const c of casas ?? []) e[c.casa] = { background: COR_CASA[c.cor ?? 'amarelo'] }
    if (selecionada && jogo) {
      e[selecionada] = { background: 'rgba(42,114,189,.55)' }
      for (const m of jogo.moves({ square: selecionada, verbose: true })) {
        e[m.to] = {
          ...e[m.to],
          background: m.captured
            ? 'radial-gradient(circle, transparent 58%, rgba(0,0,0,.28) 60%)'
            : 'radial-gradient(circle, rgba(0,0,0,.28) 20%, transparent 22%)',
        }
      }
    }
    return e
  }, [casas, selecionada, jogo, ultimoLance])

  const arrows = useMemo(() => (setas ?? []).map((s) => ({ startSquare: s.de, endSquare: s.para, color: COR_SETA[s.cor ?? 'amarelo'] ?? '#f2a93bdd' })), [setas])

  const tentar = (de: string, para: string): boolean => {
    if (!aoJogar || !jogo) return false
    const peca = jogo.get(de as Square)
    const promove = peca?.type === 'p' && (para[1] === '8' || para[1] === '1')
    const uci = `${de}${para}${promove ? 'q' : ''}`
    const legal = jogo.moves({ square: de as Square, verbose: true }).some((m) => m.to === para)
    if (!legal) return false
    setSelecionada(null)
    return aoJogar(uci)
  }

  return (
    <div className={`board-wrap${tremer ? ' shake' : ''}${aoJogar ? '' : ' disabled'}`} data-testid="tabuleiro">
      <Chessboard
        options={{
          id: 'tabuleiro',
          position: fen,
          boardOrientation: orientacao === 'pretas' ? 'black' : 'white',
          allowDragging: Boolean(aoJogar),
          allowDrawingArrows: false,
          showNotation: true,
          animationDurationInMs: 250,
          arrows,
          squareStyles: estilos,
          darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
          lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
          boardStyle: { borderRadius: '12px' },
          onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? tentar(sourceSquare, targetSquare) : false),
          onSquareClick: ({ square }) => {
            if (!aoJogar || !jogo) return
            if (selecionada && selecionada !== square) {
              if (tentar(selecionada, square)) return
            }
            const p = jogo.get(square as Square)
            if (p && p.color === jogo.turn()) setSelecionada(square as Square)
            else setSelecionada(null)
          },
        }}
      />
    </div>
  )
}
