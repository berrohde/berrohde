/**
 * ÚNICO lugar onde os nomes dos professores existem.
 * Para renomear (ex.: "Mestre Peixe"), muda só o campo `nome` aqui.
 * Nas aulas (JSON) usa-se a variável {{fischer}} / {{torre}} / {{nome}}.
 */
export type ProfessorId = 'fischer' | 'torre'

export interface Personagem {
  id: ProfessorId
  /** Nome completo, usado em falas, títulos e botões. */
  nome: string
  /** Forma curta (balões, avatar). */
  apelido: string
  descricao: string
  temas: string[]
  /** Voz (Web Speech API): tom e velocidade próprios de cada um. */
  voz: { pitch: number; rate: number }
  cor: string
}

export const PERSONAGENS: Record<ProfessorId, Personagem> = {
  fischer: {
    id: 'fischer',
    nome: 'Mestre Fischer',
    apelido: 'Fischer',
    descricao: 'Peixe enxadrista rabugento, mas de bom coração. Ensina ataque e tática.',
    temas: ['Ataque', 'Tática'],
    voz: { pitch: 0.75, rate: 1.05 },
    cor: '#2f7fd1',
  },
  torre: {
    id: 'torre',
    nome: 'Mestre Torre',
    apelido: 'Torre',
    descricao: 'Torre de pedra com cara de sábio. Calmo, paciente. Ensina base e segurança.',
    temas: ['Base', 'Segurança'],
    voz: { pitch: 0.5, rate: 0.85 },
    cor: '#8a7a62',
  },
}

export const LISTA_PROFESSORES = Object.values(PERSONAGENS)

/** Troca {{fischer}}, {{torre}} e {{nome}} (quem está falando) pelos nomes configurados acima. */
export function aplicarNomes(texto: string, falante?: ProfessorId): string {
  return texto.replace(/\{\{\s*(\w+)\s*\}\}/g, (todo, chave: string) => {
    if (chave === 'nome' && falante) return PERSONAGENS[falante].nome
    if (chave in PERSONAGENS) return PERSONAGENS[chave as ProfessorId].nome
    return todo
  })
}
