export const MAX_CORACOES = 5
export const MS_POR_CORACAO = 30 * 60 * 1000 // 1 coração a cada 30 min
export const ACERTOS_PARA_CORACAO = 5 // praticar: a cada 5 acertos em revisão/treino, +1 coração

export interface EstadoCoracoes {
  coracoes: number
  /** Quando a contagem do próximo coração começou (só vale se coracoes < MAX). */
  referencia: number
  /** Acertos de prática acumulados rumo ao próximo coração. */
  acertosPratica: number
}

export const coracoesIniciais = (agora: number): EstadoCoracoes => ({ coracoes: MAX_CORACOES, referencia: agora, acertosPratica: 0 })

/** Aplica a recarga por tempo. */
export function recarregar(e: EstadoCoracoes, agora: number): EstadoCoracoes {
  if (e.coracoes >= MAX_CORACOES) return { ...e, coracoes: MAX_CORACOES, referencia: agora }
  const passado = Math.max(0, agora - e.referencia)
  const ganhos = Math.floor(passado / MS_POR_CORACAO)
  if (ganhos <= 0) return e
  const novo = Math.min(MAX_CORACOES, e.coracoes + ganhos)
  return { ...e, coracoes: novo, referencia: novo >= MAX_CORACOES ? agora : e.referencia + ganhos * MS_POR_CORACAO }
}

export function perderCoracao(e: EstadoCoracoes, agora: number): EstadoCoracoes {
  const r = recarregar(e, agora)
  if (r.coracoes <= 0) return r
  // se estava cheio, a contagem de recarga começa agora
  const referencia = r.coracoes >= MAX_CORACOES ? agora : r.referencia
  return { ...r, coracoes: r.coracoes - 1, referencia }
}

/** Registra um acerto de prática; a cada ACERTOS_PARA_CORACAO ganha 1 coração. */
export function praticarAcerto(e: EstadoCoracoes, agora: number): EstadoCoracoes {
  const r = recarregar(e, agora)
  if (r.coracoes >= MAX_CORACOES) return { ...r, acertosPratica: 0 }
  const acertos = r.acertosPratica + 1
  if (acertos >= ACERTOS_PARA_CORACAO) {
    const coracoes = r.coracoes + 1
    return { coracoes, acertosPratica: 0, referencia: coracoes >= MAX_CORACOES ? agora : r.referencia }
  }
  return { ...r, acertosPratica: acertos }
}

/** Milissegundos até o próximo coração (0 se já está cheio). */
export function msAteProximo(e: EstadoCoracoes, agora: number): number {
  const r = recarregar(e, agora)
  if (r.coracoes >= MAX_CORACOES) return 0
  return Math.max(0, MS_POR_CORACAO - (agora - r.referencia))
}

export const temCoracao = (e: EstadoCoracoes, agora: number) => recarregar(e, agora).coracoes > 0
