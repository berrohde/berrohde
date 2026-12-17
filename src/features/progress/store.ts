import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { coracoesIniciais, perderCoracao, praticarAcerto, recarregar, type EstadoCoracoes } from './hearts'
import { diaLocal, registrarAtividade, sequenciaInicial, type EstadoSequencia } from './streak'
import { novaCartaPorErro, revisar, type CartaSrs } from './srs'
import { xpDaAula, xpDoProblema } from './xp'

export type ModoProblema = 'aula' | 'pratica' | 'revisao' | 'teste'
export type TemaConfig = 'auto' | 'claro' | 'escuro'

export interface Config {
  som: boolean
  voz: boolean
  tema: TemaConfig
}
export interface StatTema {
  acertos: number
  erros: number
}
export interface Partida {
  data: number
  nivel: number
  resultado: 'vitoria' | 'derrota' | 'empate' | 'abandono'
}

export interface Dados {
  xp: number
  coracoes: EstadoCoracoes
  sequencia: EstadoSequencia
  aulas: Record<string, { vezes: number; melhorErros: number }>
  cartas: Record<string, CartaSrs>
  temas: Record<string, StatTema>
  problemas: Record<string, { acertos: number; erros: number }>
  liberarAte: number
  testeFeito: boolean
  config: Config
  partidas: Partida[]
}

export const dadosIniciais = (agora = Date.now()): Dados => ({
  xp: 0,
  coracoes: coracoesIniciais(agora),
  sequencia: sequenciaInicial(),
  aulas: {},
  cartas: {},
  temas: {},
  problemas: {},
  liberarAte: 0,
  testeFeito: false,
  config: { som: true, voz: true, tema: 'auto' },
  partidas: [],
})

export interface ResultadoProblema {
  id: string
  temas: string[]
  /** Resolveu de primeira, sem errar. */
  acertou: boolean
  usouDica: boolean
  modo: ModoProblema
}

interface Acoes {
  concluirAula: (id: string, erros: number) => { xp: number; primeira: boolean }
  registrarProblema: (r: ResultadoProblema) => number
  errarNaAula: () => void
  concluirTeste: (ate: number) => void
  registrarPartida: (p: Partida) => void
  definirConfig: (c: Partial<Config>) => void
  resetar: () => void
}
export type Store = Dados & Acoes

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...dadosIniciais(),

      concluirAula(id, erros) {
        const s = get()
        const primeira = !s.aulas[id]
        const cheio = xpDaAula(erros)
        const xp = primeira ? cheio : Math.max(3, Math.floor(cheio / 2))
        const anterior = s.aulas[id]
        set({
          xp: s.xp + xp,
          sequencia: registrarAtividade(s.sequencia, diaLocal(new Date())),
          aulas: { ...s.aulas, [id]: { vezes: (anterior?.vezes ?? 0) + 1, melhorErros: Math.min(anterior?.melhorErros ?? 99, erros) } },
        })
        return { xp, primeira }
      },

      registrarProblema(r) {
        const s = get()
        const agora = Date.now()
        const temas = { ...s.temas }
        for (const t of r.temas) {
          const a = temas[t] ?? { acertos: 0, erros: 0 }
          temas[t] = r.acertou ? { ...a, acertos: a.acertos + 1 } : { ...a, erros: a.erros + 1 }
        }
        const p = s.problemas[r.id] ?? { acertos: 0, erros: 0 }
        const problemas = { ...s.problemas, [r.id]: r.acertou ? { ...p, acertos: p.acertos + 1 } : { ...p, erros: p.erros + 1 } }

        const cartas = { ...s.cartas }
        const carta = cartas[r.id]
        if (carta) cartas[r.id] = revisar(carta, r.acertou, agora)
        else if (!r.acertou) cartas[r.id] = novaCartaPorErro(r.id, agora)

        let coracoes = s.coracoes
        if (r.acertou && (r.modo === 'pratica' || r.modo === 'revisao')) coracoes = praticarAcerto(coracoes, agora)

        const xp = r.acertou && r.modo !== 'teste' ? xpDoProblema({ usouDica: r.usouDica, revisao: r.modo === 'revisao' }) : 0
        set({
          temas,
          problemas,
          cartas,
          coracoes,
          xp: s.xp + xp,
          sequencia: r.acertou ? registrarAtividade(s.sequencia, diaLocal(new Date())) : s.sequencia,
        })
        return xp
      },

      errarNaAula() {
        // Sistema de vidas desligado (uso pessoal): errar não tira coração.
        void perderCoracao
      },

      concluirTeste(ate) {
        set((s) => ({ testeFeito: true, liberarAte: Math.max(s.liberarAte, ate) }))
      },

      registrarPartida(p) {
        set((s) => ({ partidas: [...s.partidas, p].slice(-30) }))
      },

      definirConfig(c) {
        set((s) => ({ config: { ...s.config, ...c } }))
      },

      resetar() {
        set({ ...dadosIniciais() })
      },
    }),
    {
      name: 'xadrez-em-trilha-v1',
      version: 1,
      partialize: (s) => {
        const { concluirAula: _a, registrarProblema: _b, errarNaAula: _c, concluirTeste: _d, registrarPartida: _e, definirConfig: _f, resetar: _g, ...dados } = s
        return dados
      },
    },
  ),
)

/** Corações já com a recarga por tempo aplicada. */
export const coracoesAgora = (s: Dados, agora: number) => recarregar(s.coracoes, agora)
