import type { ResumoSessao } from './ProblemSession'
import { useEffect } from 'react'
import { sons } from '../audio/sons'

export function Resumo({ resumo, titulo, aoSair, rotulo = 'Voltar' }: { resumo: ResumoSessao; titulo: string; aoSair: () => void; rotulo?: string }) {
  useEffect(() => {
    sons.conclusao()
  }, [])
  const pct = resumo.total ? Math.round((resumo.acertos / resumo.total) * 100) : 0
  return (
    <div className="stack center" style={{ paddingTop: 24 }}>
      <div className="confetti" aria-hidden="true">{pct >= 70 ? '🎉' : '💪'}</div>
      <h1>{titulo}</h1>
      <div className="stats-grid">
        <div className="card"><div className="big">{resumo.acertos}/{resumo.total}</div><div className="muted">de primeira</div></div>
        <div className="card"><div className="big">+{resumo.xp}</div><div className="muted">XP</div></div>
      </div>
      <p className="muted">Os que erraste ficam na tua revisão para tu treinar de novo.</p>
      <button className="btn block" onClick={aoSair}>{rotulo}</button>
    </div>
  )
}
