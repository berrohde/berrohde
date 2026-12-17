import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { devidas, dominada } from '../progress/srs'
import { getProblema } from '../content/loader'
import { useStore } from '../progress/store'
import { ProblemSession, type ResumoSessao } from '../problems/ProblemSession'
import { Resumo } from '../problems/Resumo'
import { useAgora } from '../progress/useAgora'

export function ReviewPage() {
  const cartas = useStore((s) => s.cartas)
  const agora = useAgora(30000)
  const [sessao, setSessao] = useState<string[] | null>(null)
  const [resumo, setResumo] = useState<ResumoSessao | null>(null)

  const vencidas = useMemo(() => devidas(cartas, agora), [cartas, agora])
  const todas = Object.values(cartas)
  const dominadas = todas.filter(dominada).length
  const proxima = todas.filter((c) => c.proxima > agora).sort((a, b) => a.proxima - b.proxima)[0]

  if (sessao) {
    const problemas = sessao.map((id) => getProblema(id)?.problema).filter((p): p is NonNullable<typeof p> => Boolean(p))
    if (resumo) return <main className="page"><Resumo resumo={resumo} titulo="Revisão feita!" aoSair={() => { setSessao(null); setResumo(null) }} /></main>
    return <ProblemSession problemas={problemas} modo="revisao" mostrarTema aoTerminar={setResumo} />
  }

  return (
    <main className="page stack">
      <h1>Revisar</h1>
      <p className="muted">Os problemas que tu errou voltam aqui no momento certo: 15 min, 1 dia, 3 dias, 7 dias… Quanto mais acerta, mais espaçado fica.</p>
      <div className="stats-grid">
        <div className="card"><div className="big">{vencidas.length}</div><div className="muted">para revisar agora</div></div>
        <div className="card"><div className="big">{dominadas}</div><div className="muted">dominados</div></div>
      </div>
      {vencidas.length > 0 ? (
        <button className="btn block" onClick={() => setSessao(vencidas.slice(0, 10).map((c) => c.id))}>
          Começar revisão ({Math.min(10, vencidas.length)})
        </button>
      ) : (
        <div className="card center stack">
          <div style={{ fontSize: '2.5rem' }} aria-hidden="true">✅</div>
          <p><b>{todas.length === 0 ? 'Ainda não tem nada para revisar.' : 'Tudo em dia!'}</b></p>
          <p className="muted">
            {todas.length === 0
              ? 'Quando tu errar um problema, ele aparece aqui. Faz uma aula para começar!'
              : proxima
                ? `Próxima revisão em ${descrever(proxima.proxima - agora)}.`
                : 'Nenhuma revisão pendente.'}
          </p>
          <Link className="btn ghost" to="/treino">Treino livre</Link>
        </div>
      )}
    </main>
  )
}

function descrever(ms: number): string {
  const min = Math.ceil(ms / 60000)
  if (min < 60) return `${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h`
  return `${Math.round(h / 24)} dias`
}
