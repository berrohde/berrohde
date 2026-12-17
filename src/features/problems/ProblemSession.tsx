import { useState } from 'react'
import type { Problema } from '../content/schema'
import { professorDoProblema } from '../content/loader'
import type { ProfessorId } from '../characters/characters'
import { useStore, type ModoProblema } from '../progress/store'
import { ProblemSolver, type ResultadoSolver } from './ProblemSolver'

export interface ResumoSessao {
  total: number
  acertos: number
  erros: number
  xp: number
  /** Resultado de cada problema, na ordem. */
  resultados: Array<{ id: string; acertou: boolean }>
}

interface Props {
  problemas: Problema[]
  modo: ModoProblema
  /** Se definido, esse professor fala em todos; senão, o professor do tema de cada problema. */
  professor?: ProfessorId
  bloqueado?: boolean
  mostrarTema?: boolean
  aoTerminar: (r: ResumoSessao) => void
  aoErrar?: () => void
  /** Chamado a cada problema concluído (usado pelo teste de nível, por exemplo). */
  aoConcluirProblema?: (p: Problema, acertou: boolean) => void
}

export function ProblemSession({ problemas, modo, professor, bloqueado, mostrarTema, aoTerminar, aoErrar, aoConcluirProblema }: Props) {
  const [i, setI] = useState(0)
  const [resultados, setResultados] = useState<ResumoSessao['resultados']>([])
  const [xp, setXp] = useState(0)
  const registrar = useStore((s) => s.registrarProblema)
  const errarNaAula = useStore((s) => s.errarNaAula)
  const p = problemas[i]

  if (!p) return null

  const concluir = (r: ResultadoSolver) => {
    const ganho = registrar({ id: p.id, temas: p.temas, acertou: r.acertou, usouDica: r.usouDica, modo })
    aoConcluirProblema?.(p, r.acertou)
    const novos = [...resultados, { id: p.id, acertou: r.acertou }]
    const novoXp = xp + ganho
    setResultados(novos)
    setXp(novoXp)
    if (i + 1 >= problemas.length) {
      const acertos = novos.filter((x) => x.acertou).length
      aoTerminar({ total: novos.length, acertos, erros: novos.length - acertos, xp: novoXp, resultados: novos })
    } else setI(i + 1)
  }

  return (
    <div>
      <div className="center muted" style={{ fontWeight: 800, marginTop: 4 }}>
        Problema {i + 1} de {problemas.length}
      </div>
      <ProblemSolver
        key={p.id + ':' + i}
        problema={p}
        professor={professor ?? professorDoProblema(p.id)}
        aoErrar={() => {
          if (modo === 'aula') errarNaAula()
          aoErrar?.()
        }}
        aoFinalizar={concluir}
        rotuloContinuar={i + 1 >= problemas.length ? 'Terminar' : 'Próximo problema'}
        bloqueado={bloqueado}
        mostrarTema={mostrarTema}
      />
    </div>
  )
}
