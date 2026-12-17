import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chess } from 'chess.js'
import { Board } from '../board/Board'
import { Fala } from '../characters/Fala'
import { motor, notaCp } from '../engine/stockfish'
import { classificarErro } from './classify'
import { getCapitulo } from '../content/loader'
import { PERSONAGENS } from '../characters/characters'
import { useStore } from '../progress/store'
import { sons } from '../audio/sons'
import { notacaoPt } from '../../shared/notacao'

interface Nivel {
  id: number
  nome: string
  skill: number
  depth: number
  /** chance de jogar um lance aleatório (para ficar bem fácil) */
  erro: number
}
const NIVEIS: Nivel[] = [
  { id: 1, nome: 'Bem fácil', skill: 0, depth: 1, erro: 0.4 },
  { id: 2, nome: 'Fácil', skill: 2, depth: 1, erro: 0.2 },
  { id: 3, nome: 'Médio-fácil', skill: 5, depth: 2, erro: 0.08 },
  { id: 4, nome: 'Médio', skill: 9, depth: 4, erro: 0 },
  { id: 5, nome: 'Desafiador', skill: 14, depth: 8, erro: 0 },
]

type Cor = 'brancas' | 'pretas'
interface Lance {
  uci: string
  san: string
  meu: boolean
}
interface Erro {
  numero: number
  perda: number
  fenAntes: string
  jogado: string
  melhor: string | null
  sanJogado: string
  sanMelhor: string | null
  capitulo: number
  motivo: string
}

const uciParaSan = (fen: string, uci: string): string | null => {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
  } catch {
    return null
  }
}

function fenDe(lances: Lance[]): string {
  const c = new Chess()
  for (const l of lances) c.move({ from: l.uci.slice(0, 2), to: l.uci.slice(2, 4), promotion: l.uci[4] })
  return c.fen()
}

export function VsEnginePage() {
  const registrar = useStore((s) => s.registrarPartida)
  const [nivel, setNivel] = useState<Nivel>(NIVEIS[0]!)
  const [corEscolhida, setCorEscolhida] = useState<Cor | 'sorteio'>('brancas')
  const [jogo, setJogo] = useState<{ cor: Cor } | null>(null)
  const [lances, setLances] = useState<Lance[]>([])
  const [pensando, setPensando] = useState(false)
  const [fim, setFim] = useState<'vitoria' | 'derrota' | 'empate' | 'abandono' | null>(null)
  const [erros, setErros] = useState<Erro[] | null>(null)
  const [analisando, setAnalisando] = useState<number | null>(null)
  const [erroMotor, setErroMotor] = useState<string | null>(null)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])

  const fen = useMemo(() => fenDe(lances), [lances])
  const chess = useMemo(() => new Chess(fen), [fen])

  const comecar = () => {
    const cor: Cor = corEscolhida === 'sorteio' ? (Math.random() < 0.5 ? 'brancas' : 'pretas') : corEscolhida
    setJogo({ cor })
    setLances([])
    setFim(null)
    setErros(null)
    setErroMotor(null)
  }

  const verificarFim = useCallback(
    (c: Chess, cor: Cor): boolean => {
      if (c.isCheckmate()) {
        const perdeu = (c.turn() === 'w') === (cor === 'brancas')
        const r = perdeu ? 'derrota' : 'vitoria'
        setFim(r)
        registrar({ data: Date.now(), nivel: nivel.id, resultado: r })
        sons[perdeu ? 'erro' : 'conclusao']()
        return true
      }
      if (c.isDraw() || c.isStalemate()) {
        setFim('empate')
        registrar({ data: Date.now(), nivel: nivel.id, resultado: 'empate' })
        return true
      }
      return false
    },
    [registrar, nivel.id],
  )

  // vez do motor
  useEffect(() => {
    if (!jogo || fim) return
    const minhaVez = (chess.turn() === 'w') === (jogo.cor === 'brancas')
    if (minhaVez || chess.isGameOver()) return
    let cancelado = false
    setPensando(true)
    ;(async () => {
      try {
        const antes = Date.now()
        let uci: string | null = null
        const legais = chess.moves({ verbose: true })
        if (Math.random() < nivel.erro && legais.length) {
          const m = legais[Math.floor(Math.random() * legais.length)]!
          uci = m.from + m.to + (m.promotion ?? '')
        } else {
          const r = await motor().busca(fen, { depth: nivel.depth, skill: nivel.skill })
          uci = r.best
        }
        const espera = 500 - (Date.now() - antes)
        if (espera > 0) await new Promise((res) => setTimeout(res, espera))
        if (cancelado || !vivo.current || !uci) return
        const san = uciParaSan(fen, uci)
        if (!san) return
        sons.lance()
        const novos = [...lances, { uci, san, meu: false }]
        setLances(novos)
        verificarFim(new Chess(fenDe(novos)), jogo.cor)
      } catch (e) {
        setErroMotor(e instanceof Error ? e.message : 'O Stockfish não carregou.')
      } finally {
        if (!cancelado) setPensando(false)
      }
    })()
    return () => {
      cancelado = true
    }
  }, [jogo, fen, fim, lances, chess, nivel, verificarFim])

  const aoJogar = (uci: string): boolean => {
    if (!jogo || fim || pensando) return false
    const minhaVez = (chess.turn() === 'w') === (jogo.cor === 'brancas')
    if (!minhaVez) return false
    const san = uciParaSan(fen, uci)
    if (!san) return false
    sons.lance()
    const novos = [...lances, { uci, san, meu: true }]
    setLances(novos)
    verificarFim(new Chess(fenDe(novos)), jogo.cor)
    return true
  }

  const desfazer = () => {
    if (pensando || fim || !jogo) return
    const l = [...lances]
    if (l.length && !l[l.length - 1]!.meu) l.pop()
    if (l.length && l[l.length - 1]!.meu) l.pop()
    setLances(l)
  }

  const desistir = () => {
    if (!jogo) return
    setFim('abandono')
    registrar({ data: Date.now(), nivel: nivel.id, resultado: 'abandono' })
  }

  const analisar = async () => {
    if (!jogo) return
    setAnalisando(0)
    setErroMotor(null)
    try {
      const euBrancas = jogo.cor === 'brancas'
      const minhas = lances.map((l, i) => ({ l, i })).filter((x) => x.l.meu).slice(0, 40)
      const achados: Erro[] = []
      for (let k = 0; k < minhas.length; k++) {
        const { l, i } = minhas[k]!
        const antes = fenDe(lances.slice(0, i))
        const depois = fenDe(lances.slice(0, i + 1))
        const a = await motor().busca(antes, { movetime: 220 })
        const cDepois = new Chess(depois)
        let notaDepois: number
        let melhorRival: string | null = null
        if (cDepois.isCheckmate()) notaDepois = euBrancas ? 10000 : -10000
        else if (cDepois.isDraw() || cDepois.isStalemate()) notaDepois = 0
        else {
          const b = await motor().busca(depois, { movetime: 220 })
          notaDepois = notaCp(b.linhas[0])
          melhorRival = b.best
        }
        const melhor = a.linhas[0]?.move ?? a.best
        const perda = (notaCp(a.linhas[0]) - notaDepois) * (euBrancas ? 1 : -1)
        if (perda >= 100 && l.uci !== melhor) {
          const c = classificarErro(antes, l.uci, melhor ?? null, melhorRival)
          achados.push({
            numero: Math.floor(i / 2) + 1,
            perda,
            fenAntes: antes,
            jogado: l.uci,
            melhor: melhor ?? null,
            sanJogado: l.san,
            sanMelhor: melhor ? uciParaSan(antes, melhor) : null,
            capitulo: c.capitulo,
            motivo: c.motivo,
          })
        }
        if (!vivo.current) return
        setAnalisando(Math.round(((k + 1) / minhas.length) * 100))
      }
      achados.sort((x, y) => y.perda - x.perda)
      setErros(achados.slice(0, 3))
    } catch (e) {
      setErroMotor(e instanceof Error ? e.message : 'Não consegui analisar.')
    } finally {
      setAnalisando(null)
    }
  }

  /* ---------- telas ---------- */
  if (!jogo) {
    return (
      <main className="page stack">
        <h1>Jogar contra o Stockfish</h1>
        <Fala professor="fischer" texto="Quer encarar o motor? Escolhe um nível bem baixo, que eu não aguento ver passar vergonha. Depois eu analiso os teus piores lances!" expressao="neutro" />
        <div className="card stack">
          <h2>Nível</h2>
          <div className="stack" role="radiogroup" aria-label="Nível do Stockfish">
            {NIVEIS.map((n) => (
              <button key={n.id} role="radio" aria-checked={nivel.id === n.id} className={`btn ${nivel.id === n.id ? '' : 'ghost'}`} onClick={() => setNivel(n)}>
                {n.id} · {n.nome}
              </button>
            ))}
          </div>
          <h2>Tuas peças</h2>
          <div className="row" role="radiogroup" aria-label="Cor das peças">
            {(['brancas', 'pretas', 'sorteio'] as const).map((c) => (
              <button key={c} role="radio" aria-checked={corEscolhida === c} className={`btn small ${corEscolhida === c ? '' : 'ghost'}`} style={{ flex: 1 }} onClick={() => setCorEscolhida(c)}>
                {c === 'brancas' ? '♔ Brancas' : c === 'pretas' ? '♚ Pretas' : '🎲 Sorteio'}
              </button>
            ))}
          </div>
          <button className="btn block" onClick={comecar}>Começar partida</button>
        </div>
      </main>
    )
  }

  const ultimo = lances[lances.length - 1]
  const ultimoLance = ultimo ? { de: ultimo.uci.slice(0, 2), para: ultimo.uci.slice(2, 4) } : null
  const minhaVez = (chess.turn() === 'w') === (jogo.cor === 'brancas')
  const status = fim
    ? { vitoria: 'Tu venceu! 🎉', derrota: 'Tu perdeu esta. Vamos ver o que aconteceu?', empate: 'Empate.', abandono: 'Partida encerrada.' }[fim]
    : pensando
      ? 'Stockfish está pensando…'
      : chess.isCheck()
        ? minhaVez ? 'Teu rei está em xeque!' : 'Xeque no Stockfish!'
        : minhaVez ? 'Tua vez.' : 'Vez do Stockfish.'

  return (
    <main className="page stack">
      <div className="row between">
        <h1 style={{ fontSize: '1.2rem' }}>Nível {nivel.id} · {nivel.nome}</h1>
        <button className="btn ghost small" onClick={() => { setJogo(null); setFim(null) }}>Sair</button>
      </div>
      <div className="center" style={{ fontWeight: 800 }} role="status">{status}</div>
      <Board fen={fen} orientacao={jogo.cor} aoJogar={fim || pensando ? undefined : aoJogar} ultimoLance={ultimoLance} />
      {erroMotor && <div className="banner" role="alert">⚠️ {erroMotor}</div>}
      {!fim && (
        <div className="row">
          <button className="btn ghost block" onClick={desfazer} disabled={pensando || lances.length === 0}>↩ Desfazer</button>
          <button className="btn ghost block" onClick={desistir}>🏳 Desistir</button>
        </div>
      )}
      {fim && !erros && (
        <div className="stack">
          <button className="btn block" onClick={analisar} disabled={analisando !== null || lances.length < 2}>
            {analisando !== null ? `Analisando… ${analisando}%` : '🔍 Analisar minha partida'}
          </button>
          <button className="btn ghost block" onClick={() => { setJogo(null); setFim(null) }}>Nova partida</button>
        </div>
      )}
      {erros && (
        <section className="stack">
          <h2>{erros.length ? 'Teus piores lances' : 'Sem erros graves!'}</h2>
          {erros.length === 0 && <p className="muted">Não achei nenhum lance que perdesse muito. Parabéns, jogo limpo! 👏</p>}
          {erros.map((e, i) => {
            const cap = getCapitulo(e.capitulo)
            return (
              <div className="card stack" key={i}>
                <b>Lance {e.numero}: tu jogou {notacaoPt(e.sanJogado)} <span className="chip">{e.perda >= 300 ? 'erro grave' : 'erro'}</span></b>
                <Board
                  fen={e.fenAntes}
                  orientacao={jogo.cor}
                  setas={[
                    { de: e.jogado.slice(0, 2), para: e.jogado.slice(2, 4), cor: 'vermelho' },
                    ...(e.melhor ? [{ de: e.melhor.slice(0, 2), para: e.melhor.slice(2, 4), cor: 'verde' as const }] : []),
                  ]}
                />
                <p>{e.motivo}{e.sanMelhor ? ` O motor preferia ${notacaoPt(e.sanMelhor)} (seta verde).` : ''}</p>
                {cap && (
                  <Link className="btn ghost" to={`/?cap=${cap.ordem}`}>
                    📘 Estudar: {cap.titulo} ({PERSONAGENS[cap.professor].apelido})
                  </Link>
                )}
              </div>
            )
          })}
          <button className="btn block" onClick={() => { setJogo(null); setFim(null); setErros(null) }}>Nova partida</button>
        </section>
      )}
    </main>
  )
}
