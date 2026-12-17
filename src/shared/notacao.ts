/**
 * O motor de xadrez (chess.js) escreve lances em notação inglesa (K, Q, R, N, B).
 * No Brasil se usa R (rei), D (dama), T (torre), C (cavalo), B (bispo). Convertemos só na hora de mostrar.
 */
const MAPA: Record<string, string> = { K: 'R', Q: 'D', R: 'T', N: 'C', B: 'B' }

export function notacaoPt(texto: string): string {
  return texto.replace(/\b([KQRNB])([a-h]?[1-8]?x?[a-h][1-8](?:=[QRNB])?[+#]?)/g, (_m, p: string, resto: string) => {
    const r = resto.replace(/=([QRNB])/, (_x, q: string) => `=${MAPA[q]}`)
    return `${MAPA[p]}${r}`
  })
}
