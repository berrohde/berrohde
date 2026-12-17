import { useMemo, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { capitulos, todosProblemas } from '../content/loader'
import { TEMAS, temaInfo } from '../content/temas'
import { PERSONAGENS } from '../characters/characters'
import { useStore } from '../progress/store'
import { ProblemSession, type ResumoSessao } from '../problems/ProblemSession'
import { Resumo } from '../problems/Resumo'
import type { Problema } from '../content/schema'

const embaralhar = <T,>(a: T[]): T[] => {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j]!, r[i]!]
  }
  return r
}

export function FreePlayPage() {
  const { tema } = useParams()
  return tema ? <Sessao tema={tema} /> : <Lista />
}

function Lista() {
  const stats = useStore((s) => s.temas)
  const contagem = useMemo(() => {
    const m = new Map<string, number>()
    for (const { problema } of todosProblemas()) for (const t of problema.temas) m.set(t, (m.get(t) ?? 0) + 1)
    return m
  }, [])
  return (
    <main className="page stack">
      <h1>Treino livre</h1>
      <p className="muted">Escolhe um tema e treina sem gastar coração. Acertos aqui até recuperam corações!</p>
      <Link className="list-btn" to="/treino/tudo">
        <span style={{ fontSize: '1.6rem' }}>🎲</span>
        <span><span className="t">Mistura de tudo</span><br /><span className="muted">10 problemas de vários temas</span></span>
      </Link>
      {capitulos.map((cap) => {
        const temas = TEMAS.filter((t) => t.capitulo === cap.ordem && (contagem.get(t.id) ?? 0) >= 3)
        if (!temas.length) return null
        return (
          <section key={cap.id}>
            <h2 style={{ margin: '8px 0' }}>{cap.icone} {cap.titulo} <span className="chip">{PERSONAGENS[cap.professor].apelido}</span></h2>
            {temas.map((t) => {
              const s = stats[t.id]
              const tot = (s?.acertos ?? 0) + (s?.erros ?? 0)
              return (
                <Link key={t.id} className="list-btn" to={`/treino/${t.id}`}>
                  <span><span className="t">{t.titulo}</span><br /><span className="muted">{contagem.get(t.id)} problemas{tot ? ` · ${Math.round(((s?.acertos ?? 0) / tot) * 100)}% de acerto` : ''}</span></span>
                </Link>
              )
            })}
          </section>
        )
      })}
    </main>
  )
}

function Sessao({ tema }: { tema: string }) {
  const nav = useNavigate()
  const vistos = useStore((s) => s.problemas)
  const [resumo, setResumo] = useState<ResumoSessao | null>(null)
  const [rodada, setRodada] = useState(0)

  const lista: Problema[] = useMemo(() => {
    void rodada
    const todos = todosProblemas().map((x) => x.problema)
    const pool = tema === 'tudo' ? todos : todos.filter((p) => p.temas.includes(tema))
    // prioriza os que ainda não foram vistos
    const novos = embaralhar(pool.filter((p) => !vistos[p.id]))
    const velhos = embaralhar(pool.filter((p) => vistos[p.id]))
    return [...novos, ...velhos].slice(0, 10)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tema, rodada])

  if (!lista.length) {
    return (
      <main className="page center stack">
        <h1>Sem problemas aqui</h1>
        <button className="btn" onClick={() => nav('/treino')}>Voltar</button>
      </main>
    )
  }
  if (resumo) {
    return (
      <main className="page stack">
        <Resumo resumo={resumo} titulo="Treino concluído!" aoSair={() => nav('/treino')} rotulo="Escolher outro tema" />
        <button className="btn ghost block" onClick={() => { setResumo(null); setRodada((r) => r + 1) }}>Treinar mais deste tema</button>
      </main>
    )
  }
  return (
    <div>
      <div className="row" style={{ padding: '8px 14px' }}>
        <button className="iconbtn" aria-label="Sair do treino" onClick={() => nav('/treino')}>✕</button>
        <b>{tema === 'tudo' ? 'Mistura' : (temaInfo(tema)?.titulo ?? tema)}</b>
      </div>
      <ProblemSession key={rodada} problemas={lista} modo="pratica" mostrarTema={tema === 'tudo'} aoTerminar={setResumo} />
    </div>
  )
}
