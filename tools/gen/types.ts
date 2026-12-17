export interface Problema {
  id: string
  fen: string
  lances: string[]
  aceitos?: string[]
  temas: string[]
  rating: number
  dica: string
  explicacao: string
  erros?: Array<{ lance: string; texto: string }>
  mateFinal?: boolean
}
