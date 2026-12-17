import { useMemo, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { getAula, proximaAula, problemasDoTema } from '../content/loader'
import type { Passo } from '../content/schema'
import { PERSONAGENS, type ProfessorId } from '../characters/characters'
import { Fala } from '../characters/Fala'
import { Board } from '../board/Board'
import { Modal } from '../../app/ui/Modal'
import { Coracoes, formatarTempo } from '../../app/ui/Coracoes'
import { coracoesAgora, useStore } from '../progress/store'
import { msAteProximo } from '../progress/hearts'
import { useAgora } from '../progress/useAgora'
import { aulaLiberada } from '../trail/trilha'
import { sons } from '../audio/sons'
import { parar } from '../audio/voz'
import { ProblemSession } from '../problems/ProblemSession'
import { PerguntaStep } from './PerguntaStep'
import { AnimarStep } from './AnimarStep'

type Interno = { tipo: 'bastao'; texto: string; professor: ProfessorId } | { tipo: 'passo'; passo: Passo }

export function LessonPlayer() {
  const { id = '' } = useParams()
  const ref = getAula(id)
  const nav = useNavigate()
  const dados = useStore()
  const agora = useAgora(1000)

  if (!ref) return <NaoEncontrada />
  if (!aulaLiberada(dados, id)) return <Bloqueada />
  return <Aula key={id} idAula={id} nav={nav} agora={agora} />
}

function NaoEncontrada() {
  return (
    <main className="page center stack">
      <h1>Aula não encontrada</h1>
      <Link className="btn" to="/">Voltar à trilha</Link>
    </main>
  )
}
function Bloqueada() {
  return (
    <main className="page center stack">
      <h1>🔒 Essa aula ainda está trancada</h1>
      <p className="muted">Termina a aula anterior para abrir esta.</p>
      <Link className="btn" to="/">Voltar à trilha</Link>
    </main>
  )
}

function Aula({ idAula, nav, agora }: { idAula: string; nav: ReturnType<typeof useNavigate>; agora: number }) {
  const ref = getAula(idAula)!
  const { cap, aula, indice, anterior } = ref
  const prof = cap.professor
  const concluirAula = useStore((s) => s.concluirAula)
  const errarNaAula = useStore((s) => s.errarNaAula)
  const sequencia = useStore((s) => s.sequencia)
  const voz = useStore((s) => s.config.voz)
  const definirConfig = useStore((s) => s.definirConfig)
  const estado = useStore()
  const coracoes = coracoesAgora(estado, agora)

  const passos: Interno[] = useMemo(() => {
    const lista: Interno[] = []
    if (indice === 0 && anterior && anterior.professor !== cap.professor && cap.passaBastao) {
      lista.push({ tipo: 'bastao', texto: cap.passaBastao, professor: anterior.professor })
    }
    for (const p of aula.passos) lista.push({ tipo: 'passo', passo: p })
    return lista
  }, [aula, anterior, cap, indice])

  // Última posição de tabuleiro conhecida em cada passo (regra do validador).
  const fens = useMemo(() => {
    let ultimo: string | null = null
    return passos.map((p) => {
      const atual = ultimo
      if (p.tipo === 'passo') {
        const s = p.passo
        if (s.tipo === 'posicao' || s.tipo === 'pergunta') ultimo = s.fen
        else if (s.tipo === 'animar' && s.fen) ultimo = s.fen
      }
      return { antes: atual, depois: ultimo }
    })
  }, [passos])

  const [idx, setIdx] = useState(0)
  const [erros, setErros] = useState(0)
  const [fim, setFim] = useState<{ xp: number; primeira: boolean } | null>(null)
  const [sair, setSair] = useState(false)

  const semCoracoes = coracoes.coracoes <= 0 && !fim
  const errou = () => {
    setErros((e) => e + 1)
    errarNaAula()
  }
  const avancar = () => {
    sons.clique()
    if (idx + 1 >= passos.length) {
      const r = concluirAula(idAula, erros)
      sons.conclusao()
      setFim(r)
    } else setIdx(idx + 1)
  }
  const sairDaAula = () => {
    parar()
    nav('/')
  }

  if (fim) {
    const prox = proximaAula(idAula)
    const dias = sequencia.atual
    return (
      <div className="lesson">
        <main className="stage center" style={{ justifyContent: 'center', gap: 16 }}>
          <div className="confetti" aria-hidden="true">🎉</div>
          <h1>Aula concluída!</h1>
          <p className="muted">{aula.titulo}</p>
          <div className="stats-grid">
            <div className="card"><div className="big">+{fim.xp}</div><div className="muted">XP{fim.primeira ? '' : ' (repetição)'}</div></div>
            <div className="card"><div className="big">{erros}</div><div className="muted">{erros === 1 ? 'erro' : 'erros'}</div></div>
            <div className="card"><div className="big">🔥 {dias}</div><div className="muted">{dias === 1 ? 'dia seguido' : 'dias seguidos'}</div></div>
            <div className="card"><div className="big">{coracoes.coracoes}</div><div className="muted">corações</div></div>
          </div>
          <p>{erros === 0 ? 'Aula perfeita! Nenhum erro.' : 'Boa! Os erros viram revisão automática para tu fixar depois.'}</p>
        </main>
        <div className="footer">
          <Link className="btn ghost" to="/">Trilha</Link>
          {prox && aulaLiberada(useStore.getState(), prox.aula.id) && <Link className="btn" to={`/aula/${prox.aula.id}`}>Próxima aula</Link>}
        </div>
      </div>
    )
  }

  const atual = passos[idx]!
  const f = fens[idx]!
  const progresso = (idx / passos.length) * 100

  return (
    <div className="lesson">
      <header className="lesson-top">
        <button className="iconbtn" aria-label="Sair da aula" onClick={() => setSair(true)}>✕</button>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progresso)} aria-label="Progresso da aula">
          <i style={{ width: `${progresso}%` }} />
        </div>
        <button className="iconbtn" aria-pressed={voz} aria-label={voz ? 'Desligar a voz dos professores' : 'Ligar a voz dos professores'} onClick={() => definirConfig({ voz: !voz })}>
          {voz ? '🔊' : '🔇'}
        </button>
        <Coracoes n={coracoes.coracoes} tamanho="0.95rem" />
      </header>

      {atual.tipo === 'bastao' && (
        <div className="stage">
          <Fala professor={atual.professor} texto={atual.texto} expressao="neutro" />
          <div className="center muted">🤝 {PERSONAGENS[atual.professor].nome} passa a vez para {PERSONAGENS[prof].nome}.</div>
          <div style={{ flex: 1 }} />
          <div className="footer" style={{ position: 'static', background: 'none' }}>
            <button className="btn block" onClick={avancar}>Continuar</button>
          </div>
        </div>
      )}

      {atual.tipo === 'passo' && atual.passo.tipo === 'fala' && (
        <div className="stage" key={idx}>
          <Fala professor={prof} texto={atual.passo.texto} expressao={atual.passo.expressao} />
          {f.antes && <Board fen={f.antes} />}
          <div style={{ flex: 1 }} />
          <div className="footer" style={{ position: 'static', background: 'none' }}>
            <button className="btn block" onClick={avancar}>Continuar</button>
          </div>
        </div>
      )}

      {atual.tipo === 'passo' && atual.passo.tipo === 'posicao' && (
        <div className="stage" key={idx}>
          <Fala professor={prof} texto={atual.passo.texto ?? 'Olha essa posição.'} expressao={atual.passo.expressao} />
          <Board fen={atual.passo.fen} orientacao={atual.passo.orientacao} setas={atual.passo.setas} casas={atual.passo.casas} />
          <div style={{ flex: 1 }} />
          <div className="footer" style={{ position: 'static', background: 'none' }}>
            <button className="btn block" onClick={avancar}>Continuar</button>
          </div>
        </div>
      )}

      {atual.tipo === 'passo' && atual.passo.tipo === 'animar' && (f.antes || atual.passo.fen) && (
        <AnimarStep
          key={idx}
          fen={atual.passo.fen ?? f.antes!}
          lances={atual.passo.lances}
          texto={atual.passo.texto}
          expressao={atual.passo.expressao}
          professor={prof}
          setas={atual.passo.setas}
          casas={atual.passo.casas}
          orientacao={atual.passo.orientacao}
          aoContinuar={avancar}
        />
      )}

      {atual.tipo === 'passo' && atual.passo.tipo === 'pergunta' && (
        <PerguntaStep key={idx} passo={atual.passo} professor={prof} aoErrar={errou} aoContinuar={avancar} bloqueado={semCoracoes} />
      )}

      {atual.tipo === 'passo' && atual.passo.tipo === 'problemas' && (
        <ProblemasDaAula
          key={idx}
          conjunto={atual.passo.conjunto}
          tema={atual.passo.tema}
          quantidade={atual.passo.quantidade}
          inicio={atual.passo.inicio}
          professor={prof}
          bloqueado={semCoracoes}
          aoErrar={() => setErros((e) => e + 1)}
          aoTerminar={avancar}
        />
      )}

      {sair && (
        <Modal titulo="Sair da aula?" aoFechar={() => setSair(false)}>
          <p>Se saíres agora, perdes o progresso desta aula.</p>
          <div className="row">
            <button className="btn ghost block" onClick={() => setSair(false)}>Continuar</button>
            <button className="btn danger block" onClick={sairDaAula}>Sair</button>
          </div>
        </Modal>
      )}

      {semCoracoes && (
        <Modal titulo="Acabaram os corações 💔">
          <p>Sem corações não dá para continuar a aula. Tu ganha 1 coração a cada 30 minutos — ou a cada 5 acertos em revisão e treino livre.</p>
          <p className="muted">Próximo coração em {formatarTempo(msAteProximo(useStore.getState().coracoes, agora))}.</p>
          <Link className="btn block" to="/revisar" onClick={() => parar()}>Praticar para ganhar corações</Link>
          <button className="btn ghost block" onClick={sairDaAula}>Voltar à trilha</button>
        </Modal>
      )}
    </div>
  )
}

function ProblemasDaAula(props: {
  conjunto: string
  tema: string
  quantidade: number
  inicio: number
  professor: ProfessorId
  bloqueado: boolean
  aoErrar: () => void
  aoTerminar: () => void
}) {
  const lista = useMemo(() => problemasDoTema(props.conjunto, props.tema).slice(props.inicio, props.inicio + props.quantidade), [props.conjunto, props.tema, props.inicio, props.quantidade])
  const [intro, setIntro] = useState(true)
  if (intro) {
    return (
      <div className="stage">
        <Fala professor={props.professor} texto={'Hora de praticar! Resolve os problemas sozinho. Errar faz parte — só custa um coração.'} expressao="feliz" />
        <div style={{ flex: 1 }} />
        <div className="footer" style={{ position: 'static', background: 'none' }}>
          <button className="btn block" onClick={() => setIntro(false)}>Bora!</button>
        </div>
      </div>
    )
  }
  if (!lista.length) {
    return (
      <div className="stage center">
        <p>Não encontrei problemas para este tema.</p>
        <button className="btn" onClick={props.aoTerminar}>Continuar</button>
      </div>
    )
  }
  return <ProblemSession problemas={lista} modo="aula" professor={props.professor} bloqueado={props.bloqueado} aoErrar={props.aoErrar} aoTerminar={props.aoTerminar} />
}
