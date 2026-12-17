import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { capitulos } from '../content/loader'
import { PERSONAGENS } from '../characters/characters'
import { TeacherAvatar } from '../characters/TeacherAvatar'
import { useStore } from '../progress/store'
import { statusSequencia, diaLocal, sequenciaVisivel } from '../progress/streak'
import { aulaAtual, aulaLiberada, capituloLiberado, progressoCapitulo } from './trilha'
import { devidas } from '../progress/srs'

export function TrailPage() {
  const dados = useStore()
  const nav = useNavigate()
  const [busca] = useSearchParams()
  const alvo = busca.get('cap')
  const [aviso, setAviso] = useState<string | null>(null)
  const atualRef = useRef<HTMLButtonElement | null>(null)
  const atual = aulaAtual(dados)
  const hoje = diaLocal(new Date())
  const status = statusSequencia(dados.sequencia, hoje)
  const dias = sequenciaVisivel(dados.sequencia, hoje)
  const nRevisao = devidas(dados.cartas, Date.now()).length
  const nenhumaAula = Object.keys(dados.aulas).length === 0

  useEffect(() => {
    if (alvo) document.getElementById(`cap-${alvo}`)?.scrollIntoView({ block: 'start' })
    else atualRef.current?.scrollIntoView({ block: 'center' })
  }, [alvo])
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 2200)
    return () => clearTimeout(t)
  }, [aviso])

  return (
    <main className="page">
      {status === 'em-risco' && (
        <div className="banner" role="status">
          <span style={{ fontSize: '1.8rem' }} aria-hidden="true">🔥</span>
          <span>Tua sequência de {dias} {dias === 1 ? 'dia' : 'dias'} está em risco! Faz uma aula ou um treino hoje.</span>
        </div>
      )}
      {status === 'perdida' && dados.sequencia.melhor > 0 && (
        <div className="banner" role="status">
          <span style={{ fontSize: '1.8rem' }} aria-hidden="true">🌱</span>
          <span>Tua sequência recomeçou. Faz uma aula hoje para começar uma nova!</span>
        </div>
      )}
      {nRevisao > 0 && (
        <Link to="/revisar" className="list-btn" style={{ marginTop: 10 }}>
          <span style={{ fontSize: '1.6rem' }}>🔁</span>
          <span><span className="t">{nRevisao} {nRevisao === 1 ? 'problema espera' : 'problemas esperam'} revisão</span><br /><span className="muted">Revisar na hora certa ajuda a fixar.</span></span>
        </Link>
      )}
      {!dados.testeFeito && nenhumaAula && (
        <div className="card" style={{ marginTop: 12 }}>
          <h2>Já sabes jogar um pouco?</h2>
          <p className="muted" style={{ margin: '6px 0 12px' }}>Faz o teste de nível: são poucos problemas e eu libero os capítulos que tu já domina.</p>
          <Link className="btn ghost" to="/teste">Fazer o teste de nível</Link>
        </div>
      )}

      {capitulos.map((cap) => {
        const lib = capituloLiberado(dados, cap.ordem)
        const prog = progressoCapitulo(dados, cap.ordem)
        const p = PERSONAGENS[cap.professor]
        return (
          <section className="chapter" id={`cap-${cap.ordem}`} key={cap.id} aria-label={`Capítulo ${cap.ordem}: ${cap.titulo}`}>
            <div className={`chapter-head ${cap.professor}${lib ? '' : ' locked'}`}>
              <div style={{ width: 64, flex: '0 0 64px', background: 'rgba(255,255,255,.2)', borderRadius: 16, padding: 2 }}>
                <TeacherAvatar professor={cap.professor} expressao={lib ? 'feliz' : 'neutro'} />
              </div>
              <div style={{ flex: 1 }}>
                <div className="who">Capítulo {cap.ordem} · {p.nome}</div>
                <h2>{cap.icone} {cap.titulo}</h2>
                <p>{cap.subtitulo}</p>
                <div className="progress" style={{ marginTop: 8, height: 8, background: 'rgba(255,255,255,.3)' }} aria-label={`${prog.feitas} de ${prog.total} aulas`}>
                  <i style={{ width: `${(prog.feitas / prog.total) * 100}%`, background: '#fff' }} />
                </div>
              </div>
            </div>
            <div className="path">
              {cap.aulas.map((a, i) => {
                const feita = Boolean(dados.aulas[a.id])
                const livre = aulaLiberada(dados, a.id)
                const eAtual = atual === a.id
                const classe = `node${feita ? ' done' : ''}${!livre ? ' locked' : ''}${eAtual ? ' current' : ''}`
                return (
                  <button
                    key={a.id}
                    ref={eAtual ? atualRef : undefined}
                    className={classe}
                    aria-label={`Aula ${i + 1}: ${a.titulo}${feita ? ', concluída' : livre ? '' : ', trancada'}`}
                    onClick={() => (livre ? nav(`/aula/${a.id}`) : setAviso('Termina a aula anterior para abrir esta 🔒'))}
                  >
                    <span className="disc">
                      {eAtual && <span className="start-tag">COMEÇAR</span>}
                      {feita ? '✓' : livre ? '♟' : '🔒'}
                    </span>
                    <span className="label">{a.titulo}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
      {aviso && <div className="toast" role="status">{aviso}</div>}
    </main>
  )
}
