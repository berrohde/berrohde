import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { capitulos, conjuntos } from '../content/loader'
import type { Problema } from '../content/schema'
import { useStore } from '../progress/store'
import { ProblemSession } from '../problems/ProblemSession'
import { TeacherAvatar } from '../characters/TeacherAvatar'
import { Fala } from '../characters/Fala'

const POR_CAPITULO = 2
const CAPITULOS_TESTADOS = 5

function sortear(cap: number): Problema[] {
  const set = conjuntos[`cap${cap}`]
  if (!set) return []
  const base = [...set.problemas].filter((p) => p.rating <= 800).sort((a, b) => a.lances.length - b.lances.length || a.rating - b.rating)
  const pool = base.slice(0, Math.max(10, Math.floor(base.length / 2)))
  const r: Problema[] = []
  const usados = new Set<string>()
  while (r.length < POR_CAPITULO && usados.size < pool.length) {
    const p = pool[Math.floor(Math.random() * pool.length)]!
    if (usados.has(p.id)) continue
    usados.add(p.id)
    r.push(p)
  }
  return r
}

export function PlacementPage() {
  const nav = useNavigate()
  const concluir = useStore((s) => s.concluirTeste)
  const [comecou, setComecou] = useState(false)
  const [resultado, setResultado] = useState<number | null>(null)
  const lista = useMemo(() => Array.from({ length: CAPITULOS_TESTADOS }, (_, i) => sortear(i + 1)).flat(), [])
  const acertosPorCap = useRef<Record<number, number>>({})

  const terminar = () => {
    // Libera até o primeiro capítulo em que não acertou tudo.
    let ate = CAPITULOS_TESTADOS + 1
    for (let c = 1; c <= CAPITULOS_TESTADOS; c++) {
      if ((acertosPorCap.current[c] ?? 0) < POR_CAPITULO) {
        ate = c
        break
      }
    }
    concluir(ate)
    setResultado(ate)
  }

  if (resultado !== null) {
    const cap = capitulos.find((c) => c.ordem === Math.min(resultado, capitulos.length))
    return (
      <main className="page stack center">
        <div className="confetti" aria-hidden="true">🎯</div>
        <h1>Teste concluído!</h1>
        <p>{resultado === 1 ? 'Vamos começar do começo, com calma — é o melhor caminho.' : `Já abri os capítulos até o ${resultado}${cap ? ` (“${cap.titulo}”)` : ''}. Tu pode voltar nos anteriores quando quiser.`}</p>
        <button className="btn block" onClick={() => nav('/')}>Ir para a trilha</button>
      </main>
    )
  }

  if (!comecou) {
    return (
      <main className="page stack">
        <h1>Teste de nível</h1>
        <Fala professor="torre" texto={`São ${lista.length} problemas rápidos, dois de cada capítulo. Sem coração, sem pressa. Onde tu errar, a gente começa a ensinar.`} expressao="neutro" />
        <div className="card row"><div style={{ width: 70 }}><TeacherAvatar professor="fischer" expressao="pensativo" /></div><p>Não vale dica… ou vale, mas aí não conta como acerto!</p></div>
        <button className="btn block" onClick={() => setComecou(true)}>Começar o teste</button>
        <Link className="btn ghost block" to="/">Prefiro começar do zero</Link>
      </main>
    )
  }

  return (
    <ProblemSession
      problemas={lista}
      modo="teste"
      aoConcluirProblema={(p, acertou) => {
        const cap = Number(/^c(\d+)-/.exec(p.id)?.[1] ?? 0)
        if (acertou) acertosPorCap.current[cap] = (acertosPorCap.current[cap] ?? 0) + 1
      }}
      aoTerminar={terminar}
    />
  )
}
