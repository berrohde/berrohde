import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../board/Board'
import { Fala } from '../characters/Fala'
import { sons } from '../audio/sons'
import type { PassoPergunta, Expressao } from '../content/schema'
import type { ProfessorId } from '../characters/characters'

const norm = (s: string) => s.replace(/[+#!?]/g, '')

interface Props {
  passo: PassoPergunta
  professor: ProfessorId
  aoErrar: () => void
  aoContinuar: () => void
  bloqueado?: boolean
}

export function PerguntaStep({ passo, professor, aoErrar, aoContinuar, bloqueado }: Props) {
  const [fen, setFen] = useState(passo.fen)
  const [erros, setErros] = useState(0)
  const [resolvido, setResolvido] = useState(false)
  const [tremer, setTremer] = useState(false)
  const [dicaVista, setDicaVista] = useState(false)
  const [fala, setFala] = useState<{ texto: string; expressao: Expressao; tom: 'normal' | 'certo' | 'errado' }>({
    texto: passo.texto,
    expressao: passo.expressao ?? 'neutro',
    tom: 'normal',
  })
  const [chave, setChave] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  const vez = passo.orientacao ?? (passo.fen.split(' ')[1] === 'b' ? 'pretas' : 'brancas')

  const dizer = (texto: string, expressao: Expressao, tom: 'normal' | 'certo' | 'errado') => {
    setFala({ texto, expressao, tom })
    setChave((c) => c + 1)
  }

  const primeiraResposta = useMemo(() => {
    const c = new Chess(passo.fen)
    for (const r of passo.corretos) {
      try {
        const m = c.move(r)
        c.undo()
        return { de: m.from, para: m.to }
      } catch {
        /* tenta o próximo */
      }
    }
    return null
  }, [passo])

  const aoJogar = (uci: string): boolean => {
    if (resolvido || bloqueado) return false
    const c = new Chess(fen)
    let san: string
    try {
      san = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
    } catch {
      return false
    }
    const certo = passo.corretos.some((r) => norm(r) === norm(san) || r === uci)
    if (!certo) {
      const n = erros + 1
      setErros(n)
      aoErrar()
      sons.erro()
      setTremer(true)
      timer.current = setTimeout(() => setTremer(false), 450)
      const esp = passo.errosEspecificos?.find((e) => norm(e.lance) === norm(san) || e.lance === uci)
      const base = esp ? esp.texto : `${passo.feedback.erro} ${passo.erroComum}`
      dizer(n >= 2 ? `${base} (A seta verde mostra o caminho.)` : base, 'triste', 'errado')
      return false
    }
    sons.acerto()
    setFen(c.fen())
    setResolvido(true)
    dizer(passo.feedback.acerto, 'feliz', 'certo')
    return true
  }

  const setas = erros >= 2 && !resolvido && primeiraResposta ? [{ de: primeiraResposta.de, para: primeiraResposta.para, cor: 'verde' as const }] : passo.setas

  return (
    <div className="stage">
      <Fala professor={professor} expressao={fala.expressao} texto={fala.texto} tom={fala.tom} chave={chave} />
      <Board fen={fen} orientacao={vez} aoJogar={resolvido || bloqueado ? undefined : aoJogar} setas={setas} casas={passo.casas} tremer={tremer} />
      <div className="footer" style={{ position: 'static', background: 'none', padding: '4px 0 0' }}>
        {!resolvido && (
          <button
            className="btn ghost"
            disabled={bloqueado}
            onClick={() => {
              setDicaVista(true)
              dizer(passo.dica, 'pensativo', 'normal')
            }}
          >
            💡 Dica{dicaVista ? ' (de novo)' : ''}
          </button>
        )}
        {resolvido && (
          <button className="btn block" autoFocus onClick={aoContinuar}>
            Continuar
          </button>
        )}
      </div>
    </div>
  )
}
