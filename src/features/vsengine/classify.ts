import { analyzeMove } from '../../shared/tactics'
import { Chess } from 'chess.js'

export interface Classificacao {
  capitulo: number
  /** Frase curta: o que aconteceu. */
  motivo: string
}

/**
 * Descobre qual capítulo ensina o erro.
 * - fenAntes: posição antes do lance do aluno; uciAluno: lance jogado;
 * - melhorAluno: melhor lance do motor para o aluno; melhorRival: melhor resposta do motor para o rival depois do lance do aluno.
 */
export function classificarErro(fenAntes: string, uciAluno: string, melhorAluno: string | null, melhorRival: string | null): Classificacao {
  const c = new Chess(fenAntes)
  let fenDepois = fenAntes
  try {
    c.move({ from: uciAluno.slice(0, 2), to: uciAluno.slice(2, 4), promotion: uciAluno[4] })
    fenDepois = c.fen()
  } catch {
    /* ignora */
  }

  // 1) O que o rival ganhou com a resposta dele
  if (melhorRival) {
    const f = analyzeMove(fenDepois, melhorRival)
    if (f) {
      if (f.isMate) return { capitulo: 2, motivo: 'Deixaste o rei exposto a um xeque-mate.' }
      if (f.forkTargets.length >= 2) return { capitulo: 3, motivo: 'Deixaste um garfo acontecer.' }
      if (f.discovered.length > 0) return { capitulo: 5, motivo: 'Deixaste um ataque descoberto passar.' }
      if (f.pinsCreated.length > 0 || f.exploitsPin) return { capitulo: 4, motivo: 'Caíste numa cravada.' }
      if (f.capturedFree) return { capitulo: 1, motivo: 'Deixaste uma peça de graça (pendurada).' }
      if (f.captured && f.tradeUp) return { capitulo: 1, motivo: 'Perdeste material numa troca ruim.' }
    }
  }
  // 2) O que o aluno deixou de ver para ele mesmo
  if (melhorAluno) {
    const f = analyzeMove(fenAntes, melhorAluno)
    if (f) {
      if (f.isMate) return { capitulo: 2, motivo: 'Tinhas um xeque-mate e não viste.' }
      if (f.forkTargets.length >= 2) return { capitulo: 3, motivo: 'Tinhas um garfo e não viste.' }
      if (f.discovered.length > 0) return { capitulo: 5, motivo: 'Tinhas um ataque descoberto e não viste.' }
      if (f.pinsCreated.length > 0 || f.exploitsPin) return { capitulo: 4, motivo: 'Tinhas uma cravada boa e não viste.' }
      if (f.capturedFree) return { capitulo: 1, motivo: 'Tinhas uma peça de graça para capturar.' }
    }
  }
  // 3) Fase da partida
  const fen = fenAntes.split(' ')
  const pecas = (fen[0] ?? '').replace(/[^a-zA-Z]/g, '').length
  const numero = Number(fen[5] ?? 1)
  if (numero <= 10 && pecas >= 26) return { capitulo: 6, motivo: 'Lance duvidoso na abertura: centro, desenvolvimento e roque.' }
  if (pecas <= 12) return { capitulo: 7, motivo: 'Final de jogo: rei, peões e oposição fazem a diferença.' }
  return { capitulo: 1, motivo: 'Confere sempre: minhas peças estão protegidas? O lance deixa algo de graça?' }
}
