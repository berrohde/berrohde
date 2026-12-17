/** Revisão espaçada (caixas de Leitner). Erros voltam em intervalos crescentes. */
export const MIN = 60 * 1000
export const DIA = 24 * 60 * MIN
/** Intervalo por caixa: 15 min, 1 d, 3 d, 7 d, 16 d, 35 d. */
export const INTERVALOS = [15 * MIN, 1 * DIA, 3 * DIA, 7 * DIA, 16 * DIA, 35 * DIA]
export const CAIXA_MAX = INTERVALOS.length - 1

export interface CartaSrs {
  id: string // id do problema
  caixa: number
  proxima: number // timestamp
  acertos: number
  erros: number
  ultima: number
}

export function novaCartaPorErro(id: string, agora: number): CartaSrs {
  return { id, caixa: 0, proxima: agora + INTERVALOS[0]!, acertos: 0, erros: 1, ultima: agora }
}

/** Atualiza a carta depois de uma revisão. Acertou: sobe uma caixa. Errou: volta para a caixa 0. */
export function revisar(c: CartaSrs, acertou: boolean, agora: number): CartaSrs {
  const caixa = acertou ? Math.min(CAIXA_MAX, c.caixa + 1) : 0
  return {
    ...c,
    caixa,
    proxima: agora + INTERVALOS[caixa]!,
    acertos: c.acertos + (acertou ? 1 : 0),
    erros: c.erros + (acertou ? 0 : 1),
    ultima: agora,
  }
}

/** Cartas vencidas, mais atrasadas primeiro. */
export function devidas(cartas: Record<string, CartaSrs>, agora: number): CartaSrs[] {
  return Object.values(cartas)
    .filter((c) => c.proxima <= agora)
    .sort((a, b) => a.proxima - b.proxima)
}

/** Uma carta "dominada" já passou da última caixa com acerto. */
export const dominada = (c: CartaSrs) => c.caixa >= CAIXA_MAX
