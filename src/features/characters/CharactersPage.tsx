import { Link } from 'react-router-dom'
import { LISTA_PROFESSORES } from './characters'
import { TeacherAvatar } from './TeacherAvatar'
import type { Expressao } from '../content/schema'

const EXPRESSOES: Expressao[] = ['neutro', 'feliz', 'pensativo', 'triste']

export function CharactersPage() {
  return (
    <main className="page stack">
      <h1>Os professores</h1>
      {LISTA_PROFESSORES.map((p) => (
        <section key={p.id} className="card stack">
          <h2>{p.nome}</h2>
          <p>{p.descricao}</p>
          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {EXPRESSOES.map((e) => (
              <figure key={e} style={{ margin: 0, textAlign: 'center' }}>
                <TeacherAvatar professor={p.id} expressao={e} />
                <figcaption className="muted" style={{ fontSize: '0.75rem' }}>{e}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
      <Link to="/perfil" className="btn ghost">Voltar ao perfil</Link>
    </main>
  )
}
