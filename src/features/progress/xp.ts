export const XP_BASE_AULA = 20
export const XP_BONUS_PERFEITA = 10
export const XP_PROBLEMA = 5
export const XP_PROBLEMA_COM_DICA = 3
export const XP_REVISAO = 4

/** XP por terminar uma aula: base, menos penalidade por erro, mais bônus se não errou nada. */
export function xpDaAula(erros: number): number {
  const penal = Math.min(erros, 5) * 2
  const bonus = erros === 0 ? XP_BONUS_PERFEITA : 0
  return XP_BASE_AULA - penal + bonus
}

export function xpDoProblema(opts: { usouDica: boolean; revisao?: boolean }): number {
  if (opts.revisao) return XP_REVISAO
  return opts.usouDica ? XP_PROBLEMA_COM_DICA : XP_PROBLEMA
}

/** XP acumulado necessário para ALCANÇAR o nível n (nível 1 = 0 XP). */
export function xpParaNivel(n: number): number {
  if (n <= 1) return 0
  return 50 * (n - 1) * n / 2 // 2→50, 3→150, 4→300, 5→500 ...
}

export interface InfoNivel {
  nivel: number
  xpNoNivel: number
  xpParaProximo: number
  fracao: number
}

export function infoNivel(xp: number): InfoNivel {
  const total = Math.max(0, Math.floor(xp))
  let nivel = 1
  while (xpParaNivel(nivel + 1) <= total) nivel++
  const ini = xpParaNivel(nivel)
  const fim = xpParaNivel(nivel + 1)
  return { nivel, xpNoNivel: total - ini, xpParaProximo: fim - ini, fracao: (total - ini) / (fim - ini) }
}
