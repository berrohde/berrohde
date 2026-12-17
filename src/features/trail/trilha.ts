import { capitulos, todasAsAulas } from '../content/loader'
import type { Dados } from '../progress/store'

/** Uma aula está liberada se: é a primeira, a anterior está concluída, ou o capítulo foi liberado pelo teste de nível. */
export function aulaLiberada(d: Pick<Dados, 'aulas' | 'liberarAte'>, aulaId: string): boolean {
  const todas = todasAsAulas()
  const i = todas.findIndex((a) => a.aula.id === aulaId)
  if (i < 0) return false
  if (i === 0) return true
  const ref = todas[i]!
  if (ref.cap.ordem <= d.liberarAte) return true
  if (d.aulas[aulaId]) return true
  return Boolean(d.aulas[todas[i - 1]!.aula.id])
}

export function capituloLiberado(d: Pick<Dados, 'aulas' | 'liberarAte'>, ordem: number): boolean {
  const cap = capitulos.find((c) => c.ordem === ordem)
  return cap ? aulaLiberada(d, cap.aulas[0]!.id) : false
}

export function progressoCapitulo(d: Pick<Dados, 'aulas'>, ordem: number): { feitas: number; total: number } {
  const cap = capitulos.find((c) => c.ordem === ordem)
  if (!cap) return { feitas: 0, total: 0 }
  return { feitas: cap.aulas.filter((a) => d.aulas[a.id]).length, total: cap.aulas.length }
}

/** Próxima aula que o aluno deve fazer (a primeira liberada e não concluída). */
export function aulaAtual(d: Pick<Dados, 'aulas' | 'liberarAte'>): string | null {
  for (const r of todasAsAulas()) if (aulaLiberada(d, r.aula.id) && !d.aulas[r.aula.id]) return r.aula.id
  return null
}
