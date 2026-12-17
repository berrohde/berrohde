import { describe, expect, it } from 'vitest'
import { notacaoPt } from './notacao'

describe('notacaoPt', () => {
  it('converte peças para o português', () => {
    expect(notacaoPt('Nf6+ e Qxd8#')).toBe('Cf6+ e Dxd8#')
    expect(notacaoPt('Kc3 e Rae1')).toBe('Rc3 e Tae1')
    expect(notacaoPt('Bb5')).toBe('Bb5')
  })
  it('não mexe em palavras nem em lances de peão', () => {
    expect(notacaoPt('Bem-vindo, Dama e Torre. exd4 e8=Q')).toBe('Bem-vindo, Dama e Torre. exd4 e8=Q')
  })
  it('converte a peça da promoção', () => {
    expect(notacaoPt('Qe8=Q+')).toBe('De8=D+')
  })
})
