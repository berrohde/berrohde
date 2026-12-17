import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../board/Board'
import { Fala } from '../characters/Fala'
import { sons } from '../audio/sons'
import { temaInfo } from '../content/temas'
import type { Problema, Expressao } from '../content/schema'
import type { ProfessorId } from '../characters/characters'

export interface ResultadoSolver {
  acertou: boolean
  usouDica: boolean
  erros: number
}

interface Props {
  problema: Problema
  professor: ProfessorId
  /** Chamado a cada lance errado (a aula tira um coração). */
  aoErrar?: () => void
  aoFinalizar: (r: ResultadoSolver) => void
  rotuloContinuar?: string
  /** Impede jogar (ex.: sem corações). */
  bloqueado?: boolean
  mostrarTema?: boolean
}

const MAX_ERROS_ANTES_DA_RESPOSTA = 3

export function ProblemSolver({ problema, professor, aoErrar, aoFinalizar, rotuloContinuar = 'Continuar', bloqueado, mostrarTema }: Props) {
  const vez = problema.fen.split(' ')[1] === 'b' ? 'pretas' : 'brancas'
  const [fen, setFen] = useState(problema.fen)
  const [ply, setPly] = useState(0)
  const [erros, setErros] = useState(0)
  const [usouDica, setUsouDica] = useState(false)
  const [mostrouResposta, setMostrouResposta] = useState(false)
  const [resolvido, setResolvido] = useState(false)
  const [tremer, setTremer] = useState(false)
  const [ultimo, setUltimo] = useState<{ de: string; para: string } | null>(null)
  const [fala, setFala] = useState<{ texto: string; expressao: Expressao; tom: 'normal' | 'certo' | 'errado' }>({
    texto: problema.enunciado ?? `Tua vez: tu joga com as ${vez}. Acha o melhor lance!`,
    expressao: 'neutro',
    tom: 'normal',
  })
  const [chave, setChave] = useState(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const dizer = (texto: string, expressao: Expressao, tom: 'normal' | 'certo' | 'errado') => {
    setFala({ texto, expressao, tom })
    setChave((c) => c + 1)
  }

  const esperado = problema.lances[ply]
  const setaResposta = useMemo(
    () => (mostrouResposta && esperado && !resolvido ? [{ de: esperado.slice(0, 2), para: esperado.slice(2, 4), cor: 'verde' as const }] : undefined),
    [mostrouResposta, esperado, resolvido],
  )

  const aplicar = (f: string, uci: string): { fen: string; mate: boolean; san: string } | null => {
    try {
      const c = new Chess(f)
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      return { fen: c.fen(), mate: c.isCheckmate(), san: m.san }
    } catch {
      return null
    }
  }

  const finalizarOk = (mate: boolean) => {
    setResolvido(true)
    sons.acerto()
    const texto = `${mate ? 'Xeque-mate! ' : 'Isso! '}${problema.explicacao}`
    dizer(texto, 'feliz', 'certo')
  }

  const aoJogar = (uci: string): boolean => {
    if (resolvido || bloqueado) return false
    const r = aplicar(fen, uci)
    if (!r) return false
    const aceito = (esperado !== undefined && uci === esperado) || (ply === 0 && problema.aceitos?.includes(uci)) || r.mate
    if (!aceito) {
      const n = erros + 1
      setErros(n)
      aoErrar?.()
      sons.erro()
      setTremer(true)
      timers.current.push(setTimeout(() => setTremer(false), 450))
      const esp = problema.erros?.find((e) => e.lance === uci || e.lance === r.san || e.lance === r.san.replace(/[+#]/g, ''))
      let texto = esp ? esp.texto : 'Esse lance não resolve. Olha de novo: o que está ameaçado, e o que tu consegue ameaçar?'
      if (n >= MAX_ERROS_ANTES_DA_RESPOSTA) {
        setMostrouResposta(true)
        texto += ' Te mostrei a resposta na seta verde.'
      }
      dizer(texto, 'triste', 'errado')
      return false
    }
    sons.lance()
    setFen(r.fen)
    setUltimo({ de: uci.slice(0, 2), para: uci.slice(2, 4) })
    setMostrouResposta(false)
    const proximo = problema.lances[ply + 1]
    if (r.mate || !proximo) {
      finalizarOk(r.mate)
      return true
    }
    // resposta do adversário e continua
    dizer('Boa! Agora o adversário responde… continua!', 'neutro', 'normal')
    timers.current.push(
      setTimeout(() => {
        const o = aplicar(r.fen, proximo)
        if (!o) return
        sons.lance()
        setFen(o.fen)
        setUltimo({ de: proximo.slice(0, 2), para: proximo.slice(2, 4) })
        setPly(ply + 2)
        if (ply + 2 >= problema.lances.length && !problema.mateFinal) finalizarOk(false)
        else dizer('Tua vez de novo. Qual é o próximo lance?', 'pensativo', 'normal')
      }, 700),
    )
    setPly(ply + 1)
    return true
  }

  const pedirDica = () => {
    setUsouDica(true)
    dizer(problema.dica, 'pensativo', 'normal')
  }

  const tema = problema.temas.map((t) => temaInfo(t)?.titulo).find(Boolean)
  const emAndamentoOponente = !resolvido && ply % 2 === 1

  return (
    <div className="stage">
      <Fala professor={professor} expressao={fala.expressao} texto={fala.texto} tom={fala.tom} chave={chave} />
      {mostrarTema && tema && <div className="center"><span className="chip">{tema}</span></div>}
      <Board
        fen={fen}
        orientacao={vez}
        aoJogar={resolvido || emAndamentoOponente || bloqueado ? undefined : aoJogar}
        setas={setaResposta}
        tremer={tremer}
        ultimoLance={ultimo}
      />
      <div className="footer" style={{ position: 'static', background: 'none', padding: '4px 0 0' }}>
        {!resolvido && (
          <button className="btn ghost" onClick={pedirDica} disabled={bloqueado}>
            💡 Dica
          </button>
        )}
        {resolvido && (
          <button className="btn block" autoFocus onClick={() => aoFinalizar({ acertou: erros === 0, usouDica, erros })}>
            {rotuloContinuar}
          </button>
        )}
      </div>
    </div>
  )
}
