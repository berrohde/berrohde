import { z } from 'zod'

export const professorSchema = z.enum(['fischer', 'torre'])
export const expressaoSchema = z.enum(['neutro', 'feliz', 'pensativo', 'triste'])
export type Expressao = z.infer<typeof expressaoSchema>

const casa = z.string().regex(/^[a-h][1-8]$/, 'casa inválida (ex.: e4)')
const cor = z.enum(['verde', 'vermelho', 'azul', 'amarelo'])

export const setaSchema = z.object({ de: casa, para: casa, cor: cor.optional() })
export const destaqueSchema = z.object({ casa, cor: cor.optional() })
export type Seta = z.infer<typeof setaSchema>
export type Destaque = z.infer<typeof destaqueSchema>

const base = { texto: z.string().min(1).optional(), expressao: expressaoSchema.optional() }
const visual = { setas: z.array(setaSchema).optional(), casas: z.array(destaqueSchema).optional(), orientacao: z.enum(['brancas', 'pretas']).optional() }

export const falaSchema = z.object({ tipo: z.literal('fala'), texto: z.string().min(1), expressao: expressaoSchema.default('neutro') })
export const posicaoSchema = z.object({ tipo: z.literal('posicao'), fen: z.string().min(10), ...base, ...visual })
export const animarSchema = z.object({
  tipo: z.literal('animar'),
  fen: z.string().min(10).optional(), // se faltar, continua da posição atual do tabuleiro
  lances: z.array(z.string().min(2)).min(1), // SAN
  ...base,
  ...visual,
})
export const perguntaSchema = z.object({
  tipo: z.literal('pergunta'),
  fen: z.string().min(10),
  texto: z.string().min(1).default('Onde tu moveria?'),
  corretos: z.array(z.string().min(2)).min(1), // SAN (ou UCI)
  dica: z.string().min(1),
  erroComum: z.string().min(1), // explicação do erro mais comum
  errosEspecificos: z.array(z.object({ lance: z.string(), texto: z.string() })).optional(),
  feedback: z.object({ acerto: z.string().min(1), erro: z.string().min(1) }),
  expressao: expressaoSchema.optional(),
  setas: z.array(setaSchema).optional(),
  casas: z.array(destaqueSchema).optional(),
  orientacao: z.enum(['brancas', 'pretas']).optional(),
  /** Pergunta de conceito: o validador de engine não exige que a resposta seja o melhor lance do Stockfish. */
  conceito: z.boolean().optional(),
})
export const problemasStepSchema = z.object({
  tipo: z.literal('problemas'),
  conjunto: z.string(),
  tema: z.string(),
  quantidade: z.number().int().min(4).max(5),
  inicio: z.number().int().min(0).default(0),
})

export const passoSchema = z.discriminatedUnion('tipo', [falaSchema, posicaoSchema, animarSchema, perguntaSchema, problemasStepSchema])
export type Passo = z.infer<typeof passoSchema>
export type PassoPergunta = z.infer<typeof perguntaSchema>
export type PassoProblemas = z.infer<typeof problemasStepSchema>

export const aulaSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  resumo: z.string(),
  duracaoMin: z.number().min(2).max(4),
  passos: z.array(passoSchema).min(8).max(14),
})
export type Aula = z.infer<typeof aulaSchema>

export const capituloSchema = z.object({
  id: z.string(),
  ordem: z.number().int().min(1),
  titulo: z.string(),
  subtitulo: z.string(),
  professor: professorSchema,
  icone: z.string(),
  conjuntoProblemas: z.string(),
  /** Fala curta do professor ANTERIOR ao passar o bastão (só usada se o professor mudar). */
  passaBastao: z.string().optional(),
  aulas: z.array(aulaSchema).length(5),
})
export type Capitulo = z.infer<typeof capituloSchema>

export const problemaSchema = z.object({
  id: z.string(),
  fen: z.string(),
  lances: z.array(z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)).min(1), // UCI: 1º é do usuário, 2º do adversário...
  aceitos: z.array(z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)).optional(), // outros 1ºs lances aceitos
  temas: z.array(z.string()).min(1),
  rating: z.number().int().min(300).max(1200),
  dica: z.string(),
  explicacao: z.string(),
  erros: z.array(z.object({ lance: z.string(), texto: z.string() })).optional(),
  /** Instrução mostrada acima do tabuleiro (ex.: "Dá mate em 1 lance."). */
  enunciado: z.string().optional(),
  /** Em problemas de mate em 2: qualquer lance que dê mate vale no final. */
  mateFinal: z.boolean().optional(),
})
export type Problema = z.infer<typeof problemaSchema>

export const conjuntoProblemasSchema = z.object({ id: z.string(), capitulo: z.number().int(), problemas: z.array(problemaSchema).min(40) })
export type ConjuntoProblemas = z.infer<typeof conjuntoProblemasSchema>
