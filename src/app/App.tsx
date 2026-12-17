import { useEffect } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { TrailPage } from '../features/trail/TrailPage'
import { LessonPlayer } from '../features/lesson/LessonPlayer'
import { ReviewPage } from '../features/review/ReviewPage'
import { FreePlayPage } from '../features/freeplay/FreePlayPage'
import { ProfilePage } from '../features/profile/ProfilePage'
import { PlacementPage } from '../features/placement/PlacementPage'
import { CharactersPage } from '../features/characters/CharactersPage'
import { VsEnginePage } from '../features/vsengine/VsEnginePage'
import { useStore } from '../features/progress/store'
import { useAgora } from '../features/progress/useAgora'
import { coracoesAgora } from '../features/progress/store'
import { msAteProximo, MAX_CORACOES } from '../features/progress/hearts'
import { diaLocal, statusSequencia, sequenciaVisivel } from '../features/progress/streak'
import { devidas } from '../features/progress/srs'
import { infoNivel } from '../features/progress/xp'
import { definirSomAtivo } from '../features/audio/sons'
import { definirVozAtiva } from '../features/audio/voz'
import { formatarTempo } from './ui/Coracoes'
import { Link } from 'react-router-dom'

function useTema() {
  const tema = useStore((s) => s.config.tema)
  useEffect(() => {
    const aplicar = () => {
      const escuro = tema === 'escuro' || (tema === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
      document.documentElement.dataset.theme = escuro ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', escuro ? '#111a19' : '#1f6f5c')
    }
    aplicar()
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', aplicar)
    return () => mq.removeEventListener('change', aplicar)
  }, [tema])
}

function useConfigAudio() {
  const som = useStore((s) => s.config.som)
  const voz = useStore((s) => s.config.voz)
  useEffect(() => {
    definirSomAtivo(som)
  }, [som])
  useEffect(() => {
    definirVozAtiva(voz)
  }, [voz])
}

function Topo() {
  const s = useStore()
  const agora = useAgora(1000)
  const c = coracoesAgora(s, agora)
  const hoje = diaLocal(new Date())
  const dias = sequenciaVisivel(s.sequencia, hoje)
  const risco = statusSequencia(s.sequencia, hoje) === 'em-risco'
  const prox = msAteProximo(s.coracoes, agora)
  const nivel = infoNivel(s.xp)
  return (
    <header className="topbar">
      <Link to="/perfil" className="stat" aria-label={`Nível ${nivel.nivel}, ${s.xp} XP`} style={{ textDecoration: 'none' }}>
        ⭐ <span>{s.xp}</span> <small>Nv {nivel.nivel}</small>
      </Link>
      <span className={`stat${risco ? ' warn' : ''}`} role="img" aria-label={`Sequência de ${dias} dias${risco ? ', em risco' : ''}`}>
        🔥 {dias}
      </span>
      <span className="stat" role="img" aria-label={`${c.coracoes} de ${MAX_CORACOES} corações`}>
        ❤️ {c.coracoes}
        {c.coracoes < MAX_CORACOES && <small>{formatarTempo(prox)}</small>}
      </span>
    </header>
  )
}

function Navegacao() {
  const cartas = useStore((s) => s.cartas)
  const agora = useAgora(30000)
  const n = devidas(cartas, agora).length
  const itens: Array<[string, string, string]> = [
    ['/', '🗺️', 'Trilha'],
    ['/treino', '🎯', 'Treino'],
    ['/revisar', '🔁', 'Revisar'],
    ['/jogar', '♞', 'Jogar'],
    ['/perfil', '👤', 'Perfil'],
  ]
  return (
    <nav className="nav" aria-label="Principal">
      {itens.map(([to, ico, nome]) => (
        <NavLink key={to} to={to} end={to === '/'}>
          <span className="ico" aria-hidden="true">{ico}</span>
          {nome}
          {to === '/revisar' && n > 0 && <span className="badge" aria-label={`${n} para revisar`}>{n > 99 ? '99+' : n}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

function Layout() {
  const { pathname } = useLocation()
  const emAula = pathname.startsWith('/aula/')
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  if (emAula) {
    return (
      <Routes>
        <Route path="/aula/:id" element={<LessonPlayer />} />
      </Routes>
    )
  }
  const emSessao = pathname.startsWith('/treino/') || pathname === '/teste'
  return (
    <div className="app">
      {!emSessao && <Topo />}
      <Routes>
        <Route path="/" element={<TrailPage />} />
        <Route path="/revisar" element={<ReviewPage />} />
        <Route path="/treino" element={<FreePlayPage />} />
        <Route path="/treino/:tema" element={<FreePlayPage />} />
        <Route path="/jogar" element={<VsEnginePage />} />
        <Route path="/perfil" element={<ProfilePage />} />
        <Route path="/teste" element={<PlacementPage />} />
        <Route path="/professores" element={<CharactersPage />} />
        <Route path="*" element={<TrailPage />} />
      </Routes>
      {!emSessao && <Navegacao />}
    </div>
  )
}

export function App() {
  useTema()
  useConfigAudio()
  return (
    <HashRouter>
      <Layout />
    </HashRouter>
  )
}
