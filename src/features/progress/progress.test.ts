import { describe, expect, it } from 'vitest'
import { infoNivel, xpDaAula, xpDoProblema, xpParaNivel, XP_BASE_AULA, XP_BONUS_PERFEITA } from './xp'
import { MAX_CORACOES, MS_POR_CORACAO, coracoesIniciais, msAteProximo, perderCoracao, praticarAcerto, recarregar, temCoracao } from './hearts'
import { diaAnterior, diaLocal, registrarAtividade, sequenciaInicial, sequenciaVisivel, statusSequencia } from './streak'
import { CAIXA_MAX, DIA, INTERVALOS, devidas, novaCartaPorErro, revisar } from './srs'

describe('XP e níveis', () => {
  it('aula perfeita dá bônus e erros reduzem o XP', () => {
    expect(xpDaAula(0)).toBe(XP_BASE_AULA + XP_BONUS_PERFEITA)
    expect(xpDaAula(1)).toBe(XP_BASE_AULA - 2)
    expect(xpDaAula(50)).toBe(XP_BASE_AULA - 10) // penalidade limitada
  })
  it('problema com dica vale menos; revisão tem valor próprio', () => {
    expect(xpDoProblema({ usouDica: false })).toBeGreaterThan(xpDoProblema({ usouDica: true }))
    expect(xpDoProblema({ usouDica: false, revisao: true })).toBe(4)
  })
  it('níveis crescem de forma monótona', () => {
    expect(xpParaNivel(1)).toBe(0)
    expect(xpParaNivel(2)).toBe(50)
    expect(xpParaNivel(3)).toBe(150)
    expect(infoNivel(0).nivel).toBe(1)
    expect(infoNivel(49).nivel).toBe(1)
    expect(infoNivel(50).nivel).toBe(2)
    expect(infoNivel(149).nivel).toBe(2)
    expect(infoNivel(150).nivel).toBe(3)
    const i = infoNivel(100)
    expect(i.xpNoNivel).toBe(50)
    expect(i.xpParaProximo).toBe(100)
    expect(i.fracao).toBeCloseTo(0.5)
  })
})

describe('corações', () => {
  const t0 = 1_000_000
  it('começa cheio e perde 1 por erro', () => {
    let e = coracoesIniciais(t0)
    e = perderCoracao(e, t0)
    expect(e.coracoes).toBe(MAX_CORACOES - 1)
    expect(msAteProximo(e, t0)).toBe(MS_POR_CORACAO)
  })
  it('não passa de zero', () => {
    let e = coracoesIniciais(t0)
    for (let i = 0; i < 9; i++) e = perderCoracao(e, t0)
    expect(e.coracoes).toBe(0)
    expect(temCoracao(e, t0)).toBe(false)
  })
  it('recarrega 1 coração a cada 30 min, até o máximo', () => {
    let e = coracoesIniciais(t0)
    for (let i = 0; i < 5; i++) e = perderCoracao(e, t0)
    expect(recarregar(e, t0 + MS_POR_CORACAO - 1).coracoes).toBe(0)
    expect(recarregar(e, t0 + MS_POR_CORACAO).coracoes).toBe(1)
    expect(recarregar(e, t0 + 3 * MS_POR_CORACAO + 5).coracoes).toBe(3)
    expect(recarregar(e, t0 + 100 * MS_POR_CORACAO).coracoes).toBe(MAX_CORACOES)
  })
  it('mantém o resto da contagem ao recarregar parcialmente', () => {
    let e = coracoesIniciais(t0)
    for (let i = 0; i < 5; i++) e = perderCoracao(e, t0)
    const r = recarregar(e, t0 + MS_POR_CORACAO + 1000)
    expect(r.coracoes).toBe(1)
    expect(msAteProximo(r, t0 + MS_POR_CORACAO + 1000)).toBe(MS_POR_CORACAO - 1000)
  })
  it('praticar: 5 acertos devolvem 1 coração', () => {
    let e = coracoesIniciais(t0)
    e = perderCoracao(e, t0)
    for (let i = 0; i < 4; i++) e = praticarAcerto(e, t0)
    expect(e.coracoes).toBe(MAX_CORACOES - 1)
    e = praticarAcerto(e, t0)
    expect(e.coracoes).toBe(MAX_CORACOES)
  })
})

describe('sequência diária', () => {
  it('formata a data local e calcula o dia anterior (virada de mês e ano)', () => {
    expect(diaLocal(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(diaAnterior('2026-03-01')).toBe('2026-02-28')
    expect(diaAnterior('2026-01-01')).toBe('2025-12-31')
  })
  it('conta dias seguidos e não duplica no mesmo dia', () => {
    let s = sequenciaInicial()
    s = registrarAtividade(s, '2026-05-01')
    s = registrarAtividade(s, '2026-05-01')
    expect(s.atual).toBe(1)
    s = registrarAtividade(s, '2026-05-02')
    s = registrarAtividade(s, '2026-05-03')
    expect(s.atual).toBe(3)
    expect(s.melhor).toBe(3)
  })
  it('zera depois de pular um dia, mas guarda o recorde', () => {
    let s = sequenciaInicial()
    for (const d of ['2026-05-01', '2026-05-02', '2026-05-03']) s = registrarAtividade(s, d)
    s = registrarAtividade(s, '2026-05-05')
    expect(s.atual).toBe(1)
    expect(s.melhor).toBe(3)
  })
  it('status: feita hoje, em risco (lembrete) e perdida', () => {
    let s = sequenciaInicial()
    expect(statusSequencia(s, '2026-05-01')).toBe('nenhuma')
    s = registrarAtividade(s, '2026-05-01')
    expect(statusSequencia(s, '2026-05-01')).toBe('feita-hoje')
    expect(statusSequencia(s, '2026-05-02')).toBe('em-risco')
    expect(statusSequencia(s, '2026-05-03')).toBe('perdida')
    expect(sequenciaVisivel(s, '2026-05-03')).toBe(0)
    expect(sequenciaVisivel(s, '2026-05-02')).toBe(1)
  })
})

describe('revisão espaçada', () => {
  const t0 = 5_000_000
  it('erro cria carta na caixa 0 com o menor intervalo', () => {
    const c = novaCartaPorErro('p1', t0)
    expect(c.caixa).toBe(0)
    expect(c.proxima).toBe(t0 + INTERVALOS[0]!)
  })
  it('acertos sobem de caixa e os intervalos crescem', () => {
    let c = novaCartaPorErro('p1', t0)
    let prev = c.proxima - t0
    let t = t0
    for (let i = 0; i < CAIXA_MAX; i++) {
      t = c.proxima
      c = revisar(c, true, t)
      const intervalo = c.proxima - t
      expect(intervalo).toBeGreaterThan(prev)
      prev = intervalo
    }
    expect(c.caixa).toBe(CAIXA_MAX)
    c = revisar(c, true, c.proxima)
    expect(c.caixa).toBe(CAIXA_MAX) // não passa do máximo
  })
  it('errar volta para a caixa 0', () => {
    let c = novaCartaPorErro('p1', t0)
    c = revisar(c, true, c.proxima)
    c = revisar(c, true, c.proxima)
    expect(c.caixa).toBe(2)
    c = revisar(c, false, c.proxima)
    expect(c.caixa).toBe(0)
    expect(c.erros).toBe(2)
  })
  it('devidas só traz as vencidas, mais atrasadas primeiro', () => {
    const a = { ...novaCartaPorErro('a', t0), proxima: t0 + 10 }
    const b = { ...novaCartaPorErro('b', t0), proxima: t0 + 5 }
    const c = { ...novaCartaPorErro('c', t0), proxima: t0 + DIA }
    const lista = devidas({ a, b, c }, t0 + 20)
    expect(lista.map((x) => x.id)).toEqual(['b', 'a'])
  })
})
