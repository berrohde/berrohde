export interface EstadoSequencia {
  atual: number
  melhor: number
  /** Último dia (YYYY-MM-DD, horário local) com atividade. */
  ultimoDia: string | null
}

export const sequenciaInicial = (): EstadoSequencia => ({ atual: 0, melhor: 0, ultimoDia: null })

/** Data local em YYYY-MM-DD. */
export function diaLocal(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dia}`
}

export function diaAnterior(dia: string): string {
  const [y, m, d] = dia.split('-').map(Number) as [number, number, number]
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() - 1)
  return diaLocal(dt)
}

/** Registra atividade no dia `hoje`. */
export function registrarAtividade(e: EstadoSequencia, hoje: string): EstadoSequencia {
  if (e.ultimoDia === hoje) return e
  const atual = e.ultimoDia === diaAnterior(hoje) ? e.atual + 1 : 1
  return { atual, melhor: Math.max(e.melhor, atual), ultimoDia: hoje }
}

export type StatusSequencia = 'nenhuma' | 'feita-hoje' | 'em-risco' | 'perdida'

/** em-risco = tinha sequência ontem e ainda não praticou hoje (lembrete visual). */
export function statusSequencia(e: EstadoSequencia, hoje: string): StatusSequencia {
  if (!e.ultimoDia || e.atual === 0) return 'nenhuma'
  if (e.ultimoDia === hoje) return 'feita-hoje'
  if (e.ultimoDia === diaAnterior(hoje)) return 'em-risco'
  return 'perdida'
}

/** Sequência efetiva para mostrar: se perdeu, mostra 0. */
export function sequenciaVisivel(e: EstadoSequencia, hoje: string): number {
  return statusSequencia(e, hoje) === 'perdida' ? 0 : e.atual
}
