// Textos falados pelos professores que NÃO vêm direto do JSON: ficam aqui para que o app e o
// gerador de áudio (tools/audio/enumerar-falas.ts) usem exatamente as mesmas frases.
import { aplicarNomes, type ProfessorId } from '../characters/characters'
import { notacaoPt } from '../../shared/notacao'

export const FALA = {
  problemaAdversario: 'Boa! Agora o adversário responde… continua!',
  problemaDeNovo: 'Tua vez de novo. Qual é o próximo lance?',
  problemaErroGenerico: 'Esse lance não resolve. Olha de novo: o que está ameaçado, e o que tu consegue ameaçar?',
  problemaSeta: ' Te mostrei a resposta na seta verde.',
  perguntaSeta: ' (A seta verde mostra o caminho.)',
  posicaoPadrao: 'Olha essa posição.',
  animarPadrao: 'Olha só o que acontece…',
  praticar: 'Hora de praticar! Resolve os problemas sozinho. Errar faz parte.',
  vsEngine: 'Quer encarar o motor? Escolhe um nível bem baixo, que eu não aguento ver passar vergonha. Depois eu analiso os teus piores lances!',
} as const

export const falaTeste = (n: number) => `São ${n} problemas rápidos, dois de cada capítulo. Sem pressa. Onde tu errar, a gente começa a ensinar.`
export const falaProblemaInicial = (enunciado: string | undefined, vez: 'brancas' | 'pretas') => enunciado ?? `Tua vez: tu joga com as ${vez}. Acha o melhor lance!`
/** `sanPrincipal`: quando o jogador acertou com OUTRO lance aceito, o texto cita o lance principal da explicação. */
export const falaProblemaAcerto = (explicacao: string, mate: boolean, sanPrincipal?: string) =>
  `${mate ? 'Xeque-mate! ' : 'Isso! '}${sanPrincipal ? `Esse lance também serve. O lance principal era ${sanPrincipal}. ` : ''}${explicacao}`
export const falaProblemaErro = (texto: string | undefined, comSeta: boolean) => `${texto ?? FALA.problemaErroGenerico}${comSeta ? FALA.problemaSeta : ''}`
/** "Mover o peão…" -> "O erro mais comum é mover o peão…" (o JSON descreve o erro com um verbo no infinitivo). */
export const frasePorErroComum = (erroComum: string) => {
  const infinitivo = /^(Se )?[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(ar|er|ir|or)\b/.test(erroComum)
  return infinitivo ? `O erro mais comum é ${erroComum.charAt(0).toLowerCase()}${erroComum.slice(1)}` : `Um erro comum: ${erroComum}`
}
export const falaPerguntaErro = (esp: string | undefined, feedbackErro: string, erroComum: string, comSeta: boolean) => {
  const base = esp ?? `${feedbackErro} ${frasePorErroComum(erroComum)}`
  return comSeta ? `${base}${FALA.perguntaSeta}` : base
}

/** Limpa o texto para a síntese de voz (sem emojis nem marcas de formatação). */
export function limparParaVoz(texto: string): string {
  return texto
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** O texto exato que chega à voz: nomes aplicados, notação em português e limpeza. */
export const textoParaVoz = (professor: ProfessorId, bruto: string) =>
  limparParaVoz(aplicarNomes(notacaoPt(aplicarNomes(bruto, professor)), professor))

/** Hash estável (FNV-1a) do que é falado; o gerador de áudio usa a mesma conta. */
export function chaveFala(professor: string, texto: string): string {
  let h = 0x811c9dc5
  const t = professor + '|' + texto
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}
