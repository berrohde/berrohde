import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore, type TemaConfig } from '../progress/store'
import { infoNivel } from '../progress/xp'
import { diaLocal, sequenciaVisivel } from '../progress/streak'
import { TEMAS, temaInfo } from '../content/temas'
import { capitulos, getCapitulo } from '../content/loader'
import { PERSONAGENS } from '../characters/characters'
import { TeacherAvatar } from '../characters/TeacherAvatar'
import { Modal } from '../../app/ui/Modal'
import { vozDisponivel } from '../audio/voz'

export function ProfilePage() {
  const s = useStore()
  const [confirmar, setConfirmar] = useState(false)
  const nivel = infoNivel(s.xp)
  const dias = sequenciaVisivel(s.sequencia, diaLocal(new Date()))
  const resolvidos = Object.values(s.problemas).filter((p) => p.acertos > 0 || p.erros > 0).length
  const acertos = Object.values(s.temas).reduce((a, t) => a + t.acertos, 0)
  const erros = Object.values(s.temas).reduce((a, t) => a + t.erros, 0)
  const pct = acertos + erros ? Math.round((acertos / (acertos + erros)) * 100) : 0
  const aulasFeitas = Object.keys(s.aulas).length
  const totalAulas = capitulos.reduce((a, c) => a + c.aulas.length, 0)

  const porTema = TEMAS.map((t) => ({ t, st: s.temas[t.id] })).filter((x) => x.st && x.st.acertos + x.st.erros > 0)
  const fracos = porTema
    .map(({ t, st }) => ({ t, tot: st!.acertos + st!.erros, taxa: st!.acertos / (st!.acertos + st!.erros) }))
    .filter((x) => x.tot >= 3 && x.taxa < 0.7)
    .sort((a, b) => a.taxa - b.taxa)
    .slice(0, 3)

  return (
    <main className="page stack">
      <div className="card row">
        <div style={{ width: 84 }}><TeacherAvatar professor="fischer" expressao="feliz" /></div>
        <div style={{ flex: 1 }}>
          <h1>Nível {nivel.nivel}</h1>
          <div className="progress" style={{ margin: '8px 0 4px' }} role="progressbar" aria-valuenow={Math.round(nivel.fracao * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso para o próximo nível"><i style={{ width: `${nivel.fracao * 100}%` }} /></div>
          <small className="muted">{nivel.xpNoNivel} / {nivel.xpParaProximo} XP para o nível {nivel.nivel + 1}</small>
        </div>
        <div style={{ width: 84 }}><TeacherAvatar professor="torre" expressao="neutro" /></div>
      </div>

      <div className="stats-grid">
        <div className="card"><div className="big">⭐ {s.xp}</div><div className="muted">XP total</div></div>
        <div className="card"><div className="big">🔥 {dias}</div><div className="muted">sequência (melhor: {s.sequencia.melhor})</div></div>
        <div className="card"><div className="big">{aulasFeitas}/{totalAulas}</div><div className="muted">aulas</div></div>
        <div className="card"><div className="big">{resolvidos}</div><div className="muted">problemas feitos</div></div>
        <div className="card"><div className="big">{pct}%</div><div className="muted">acerto de primeira</div></div>
        <div className="card"><div className="big">{s.partidas.length}</div><div className="muted">partidas vs Stockfish</div></div>
      </div>

      <section className="card stack">
        <h2>Temas para melhorar</h2>
        {fracos.length === 0 && <p className="muted">{porTema.length ? 'Nenhum tema fraco por enquanto. Segue assim! 💪' : 'Resolve alguns problemas e eu te mostro onde tu mais erra.'}</p>}
        {fracos.map(({ t, taxa, tot }) => {
          const cap = getCapitulo(t.capitulo)
          return (
            <div key={t.id} className="stack" style={{ gap: 6 }}>
              <div className="bar"><b>{t.titulo}</b><span>{Math.round(taxa * 100)}% ({tot})</span></div>
              <div className="row">
                <Link className="btn small" to={`/treino/${t.id}`}>Treinar</Link>
                {cap && <Link className="btn ghost small" to={`/?cap=${cap.ordem}`}>Capítulo {cap.ordem} com {PERSONAGENS[cap.professor].apelido}</Link>}
              </div>
            </div>
          )
        })}
      </section>

      <section className="card stack">
        <h2>Acerto por tema</h2>
        {porTema.length === 0 && <p className="muted">Ainda sem dados.</p>}
        {porTema.map(({ t, st }) => {
          const tot = st!.acertos + st!.erros
          const p = Math.round((st!.acertos / tot) * 100)
          return (
            <div className="bar" key={t.id}>
              <span>{temaInfo(t.id)?.titulo}</span>
              <b>{p}%</b>
              <div className="progress" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={`Acerto em ${t.titulo}`}><i style={{ width: `${p}%` }} /></div>
            </div>
          )
        })}
      </section>

      <section className="card stack">
        <h2>Configurações</h2>
        <label className="switch">
          <span>Sons (acerto e erro)</span>
          <input type="checkbox" checked={s.config.som} onChange={(e) => s.definirConfig({ som: e.target.checked })} />
        </label>
        <label className="switch">
          <span>Voz dos professores{vozDisponivel() ? '' : ' (indisponível neste aparelho)'}</span>
          <input type="checkbox" checked={s.config.voz} disabled={!vozDisponivel()} onChange={(e) => s.definirConfig({ voz: e.target.checked })} />
        </label>
        <label className="switch">
          <span>Tema</span>
          <select className="sel" value={s.config.tema} onChange={(e) => s.definirConfig({ tema: e.target.value as TemaConfig })}>
            <option value="auto">Automático</option>
            <option value="claro">Claro</option>
            <option value="escuro">Escuro</option>
          </select>
        </label>
        <Link to="/professores" className="btn ghost">Conhecer os professores</Link>
        <Link to="/teste" className="btn ghost">Refazer o teste de nível</Link>
        <button className="btn danger" onClick={() => setConfirmar(true)}>Apagar todo o progresso</button>
      </section>

      {confirmar && (
        <Modal titulo="Apagar tudo?" aoFechar={() => setConfirmar(false)}>
          <p>Isso apaga XP, sequência, aulas e revisões deste aparelho. Não dá para desfazer.</p>
          <div className="row">
            <button className="btn ghost block" onClick={() => setConfirmar(false)}>Cancelar</button>
            <button className="btn danger block" onClick={() => { s.resetar(); setConfirmar(false) }}>Apagar</button>
          </div>
        </Modal>
      )}
    </main>
  )
}
