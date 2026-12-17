import { capituloSchema, conjuntoProblemasSchema, type Aula, type Capitulo, type ConjuntoProblemas, type Problema } from './schema'
import type { ProfessorId } from '../characters/characters'

const capMods = import.meta.glob('/content/chapters/*.json', { eager: true, import: 'default' }) as Record<string, unknown>
const probMods = import.meta.glob('/content/problems/*.json', { eager: true, import: 'default' }) as Record<string, unknown>

export const capitulos: Capitulo[] = Object.keys(capMods)
  .sort()
  .map((k) => capituloSchema.parse(capMods[k]))
  .sort((a, b) => a.ordem - b.ordem)

export const conjuntos: Record<string, ConjuntoProblemas> = {}
for (const k of Object.keys(probMods).sort()) {
  const c = conjuntoProblemasSchema.parse(probMods[k])
  conjuntos[c.id] = c
}

export interface AulaRef {
  cap: Capitulo
  aula: Aula
  indice: number
  anterior: Capitulo | undefined
}

const aulasPorId = new Map<string, AulaRef>()
capitulos.forEach((cap, ci) => cap.aulas.forEach((aula, indice) => aulasPorId.set(aula.id, { cap, aula, indice, anterior: capitulos[ci - 1] })))

export const getAula = (id: string): AulaRef | undefined => aulasPorId.get(id)
export const getCapitulo = (idOuOrdem: string | number): Capitulo | undefined => capitulos.find((c) => c.id === idOuOrdem || c.ordem === idOuOrdem)
export const todasAsAulas = (): AulaRef[] => [...aulasPorId.values()]

export function proximaAula(id: string): AulaRef | undefined {
  const todas = todasAsAulas()
  const i = todas.findIndex((a) => a.aula.id === id)
  return i >= 0 ? todas[i + 1] : undefined
}

const problemaPorId = new Map<string, { problema: Problema; capitulo: Capitulo }>()
for (const cap of capitulos) {
  const set = conjuntos[cap.conjuntoProblemas]
  if (set) for (const p of set.problemas) problemaPorId.set(p.id, { problema: p, capitulo: cap })
}
export const getProblema = (id: string) => problemaPorId.get(id)
export const professorDoProblema = (id: string): ProfessorId => problemaPorId.get(id)?.capitulo.professor ?? 'torre'

export function problemasDoTema(conjunto: string, tema: string): Problema[] {
  return conjuntos[conjunto]?.problemas.filter((p) => p.temas.includes(tema)) ?? []
}
export function todosProblemas(): Array<{ problema: Problema; capitulo: Capitulo }> {
  return [...problemaPorId.values()]
}
