// Textos (pt-BR, "tu") gerados para os problemas a partir das características detectadas.
import { ART, NOME, VAL, type Features, type Pc } from './features.ts'
import { mulberry32 } from './rng.ts'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const nomes = (ps: Pc[]) => ps.map((p) => `${ART[p.type]} em ${p.sq}`)
const lista = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1])
const pick = <T>(arr: T[], seed: number): T => arr[Math.floor(mulberry32(seed)() * arr.length)] as T

export interface Texto {
  dica: string
  explicacao: string
  erros?: Array<{ lance: string; texto: string }>
}

export function textoPara(tema: string, f: Features, _seed: number, extra?: { isca?: { uci: string; san: string; piece: string } }): Texto {
  const to = f.move.to
  const p = f.piece
  switch (tema) {
    case 'mate-corredor':
      return {
        dica: 'O rei está preso na última fileira pelos próprios peões. Procura um xeque ao longo dessa fileira.',
        explicacao: `${cap(ART[p])} vai para ${to} e dá xeque na última fileira. Os peões do próprio rei fecham a saída, e nada bloqueia nem captura: é o mate de corredor!`,
      }
    case 'mate-dama':
      return {
        dica: 'Procura um xeque de dama em que o rei não tenha nenhuma casa livre para fugir.',
        explicacao: `A dama vai para ${to}. O rei não pode capturá-la, nenhuma peça bloqueia e todas as casas de fuga estão cobertas. É mate!`,
      }
    case 'mate-torre':
      return {
        dica: 'Procura um xeque de torre que deixe o rei sem casas de fuga.',
        explicacao: `A torre vai para ${to} e dá xeque. O rei não tem para onde ir, ninguém bloqueia e ninguém captura a torre. Mate!`,
      }
    case 'mate1':
      return {
        dica: 'Confere todos os xeques possíveis. Em qual deles o rei não escapa?',
        explicacao: `${cap(ART[p])} vai para ${to}: xeque sem fuga, sem bloqueio e sem captura. Isso é mate em 1 lance!`,
      }
    case 'garfo-cavalo':
      return {
        dica: 'Procura uma casa onde o cavalo ataque duas peças valiosas ao mesmo tempo.',
        explicacao: `O cavalo pula para ${to} e ataca ${lista(nomes(f.forkTargets))} ao mesmo tempo. O adversário só consegue salvar uma delas: é um garfo de cavalo!`,
      }
    case 'garfo-peao':
      return {
        dica: 'Um peão também sabe fazer garfo: ele ataca as duas casas da frente na diagonal. Avança com ele!',
        explicacao: `O peão avança para ${to} e ataca ${lista(nomes(f.forkTargets))} de uma vez. Peão vale pouco, então não adianta capturá-lo com peça grande: garfo de peão!`,
      }
    case 'garfo-dama':
      return {
        dica: 'A dama chega em uma casa segura e ataca duas peças ao mesmo tempo.',
        explicacao: `A dama vai para ${to}, uma casa segura, e ataca ${lista(nomes(f.forkTargets))}. Uma delas vai cair: garfo de dama!`,
      }
    case 'garfo-xeque': {
      const alvo = f.forkTargets.filter((t) => t.type !== 'k')
      return {
        dica: 'Procura um lance que dê xeque e, ao mesmo tempo, ataque outra peça.',
        explicacao: `${cap(ART[p])} vai para ${to}: dá xeque ao rei e ainda ataca ${lista(nomes(alvo))}. O rei tem de resolver o xeque, e tu leva a outra peça. É um garfo com o rei!`,
      }
    }
    case 'cravada-absoluta':
    case 'cravada-relativa':
    case 'cravada-criar': {
      const pin = f.pinsCreated[0]!
      return pin.absolute
        ? {
            dica: 'Procura uma peça inimiga que esteja na mesma linha do rei dele. Se tu atacar por essa linha, ela fica presa.',
            explicacao: `${cap(ART[p])} vai para ${to} e crava ${ART[pin.pinned.type]} em ${pin.pinned.sq}: ela não pode sair da frente do rei, senão o rei ficaria em xeque. Isso é uma cravada absoluta!`,
          }
        : {
            dica: 'Procura uma peça inimiga que esteja na frente de outra mais valiosa, na mesma linha.',
            explicacao: `${cap(ART[p])} vai para ${to} e crava ${ART[pin.pinned.type]} em ${pin.pinned.sq} contra ${ART[pin.behind.type]} em ${pin.behind.sq}. Se ela sair, tu captura a peça de trás. É uma cravada relativa!`,
          }
    }
    case 'cravada-explorar': {
      const pin = f.exploitsPin!
      return {
        dica: 'Uma peça do adversário está cravada e não pode se mexer direito. Ataca ela!',
        explicacao: `${cap(ART[pin.pinned.type])} em ${pin.pinned.sq} está cravada por ${ART[pin.pinner.type]} em ${pin.pinner.sq}. ${f.move.captured ? 'Captura-a' : 'Ataca-a'} com ${f.san} e ela não consegue fugir sem causar prejuízo.`,
      }
    }
    case 'cravada-escapar': {
      const pin = f.escapesPin!
      return {
        dica: 'Uma peça tua está cravada. Pensa em como desfazer a cravada: capturar quem crava, bloquear ou mexer o que está atrás.',
        explicacao: `Tua ${NOME[pin.pinned.type]} em ${pin.pinned.sq} estava cravada por ${ART[pin.pinner.type]} em ${pin.pinner.sq}. Com ${f.san} tu desfaz a cravada e a peça volta a ficar livre.`,
      }
    }
    case 'xeque-duplo':
      return {
        dica: 'Procura um lance que faça duas peças darem xeque ao mesmo tempo.',
        explicacao: `${f.san} abre a linha de uma peça e a peça que se moveu também dá xeque. Dois xeques de uma vez: o rei é obrigado a se mover. É um xeque duplo!`,
      }
    case 'xeque-descoberto':
      return {
        dica: 'Move uma peça que está na frente de outra tua: a de trás dá xeque. E a que se moveu pode fazer outra coisa!',
        explicacao: `Ao mover ${ART[p]} para ${to}, tu libera a linha de outra peça que dá xeque ao rei. O adversário precisa responder ao xeque, e a peça que se moveu ainda faz outra ameaça. Isso é um xeque descoberto!`,
      }
    case 'descoberto': {
      const d = f.discovered[0]!
      return {
        dica: 'Tem uma peça tua na frente de outra de longo alcance. Se a da frente sair com ameaça, a de trás ataca também.',
        explicacao: `${cap(ART[p])} sai de ${f.move.from} e abre a linha de ${ART[d.slider.type]} em ${d.slider.sq}, que passa a atacar ${ART[d.target.type]} em ${d.target.sq}. São duas ameaças de uma vez: ataque descoberto!`,
      }
    }
    case 'pendurada':
      return {
        dica: 'Tem uma peça do adversário sem nenhuma defesa. Qual?',
        explicacao: `${cap(ART[f.captured!])} em ${to} estava pendurada: ninguém a protegia. ${f.san} é captura de graça, sem risco nenhum!`,
      }
    case 'troca-boa':
      return {
        dica: 'Compara o valor das peças: dá para capturar algo mais valioso com uma peça mais barata?',
        explicacao: `${cap(ART[p])} (vale ${VAL[p]}) captura ${ART[f.captured!]} (vale ${VAL[f.captured!]}). Mesmo se recapturarem, tu sai ganhando material nessa troca.`,
      }
    case 'proteger': {
      const h = f.hangingBefore[0]!
      return {
        dica: 'Alguma peça tua está atacada sem proteção. Salva ela antes de qualquer outra coisa.',
        explicacao: `Tua ${NOME[h.type]} em ${h.sq} estava em perigo. ${f.san} resolve: ${f.captured ? 'tu captura quem ameaçava' : 'tu a protege ou a tira do ataque'}, sem criar outro problema.`,
      }
    }
    case 'isca':
    case 'armadilha': {
      const i = extra?.isca
      return {
        dica: 'Antes de capturar, pergunta: "se eu pegar, o que acontece no lance seguinte?"',
        explicacao: `Capturar com ${i?.san ?? 'aquela peça'} parecia ganhar material, mas a peça seria capturada logo depois: era uma isca! O melhor lance era ${f.san}.`,
        erros: i ? [{ lance: i.uci, texto: `Caiu na isca! Depois de ${i.san}, a peça que capturou é apanhada de volta e tu sai perdendo.` }] : undefined,
      }
    }
    case 'centro':
      return {
        dica: 'Ocupa o centro com um peão: e4, d4, e5 ou d5.',
        explicacao: `${f.san} põe um peão no centro. Peões no centro dão espaço e abrem caminho para o bispo e a dama.`,
      }
    case 'desenvolver':
      return {
        dica: 'Tira uma peça menor (cavalo ou bispo) da fileira de trás e põe ela para jogar.',
        explicacao: `${f.san} desenvolve ${ART[p]} para ${to}, onde ela olha para o centro. Quem desenvolve primeiro ataca primeiro!`,
      }
    case 'roque':
      return {
        dica: 'O rei ainda está no meio. Existe um lance que põe ele em segurança e já ativa a torre.',
        explicacao: `${f.san} é o roque: o rei vai para um canto protegido pelos peões e a torre entra no jogo, tudo em um só lance.`,
      }
    case 'dama-cedo':
      return {
        dica: 'A dama adversária saiu cedo demais. Que peça pequena consegue atacá-la enquanto tu desenvolve?',
        explicacao: `${f.san} ataca a dama do adversário e ainda desenvolve ${ART[p]}. Ele vai perder tempo fugindo, e tu continua desenvolvendo.`,
      }
    case 'xeque-resposta': {
      const tipo = f.piece === 'k' && !f.captured ? 'fuga' : f.captured ? 'captura' : 'bloqueio'
      return {
        dica: 'Tu está em xeque! As saídas são: mover o rei, bloquear o caminho ou capturar a peça que dá o xeque.',
        explicacao:
          tipo === 'fuga'
            ? `O rei foge para ${to}, uma casa que nenhuma peça inimiga ataca. Foi uma fuga!`
            : tipo === 'captura'
              ? `${f.san} captura a peça que dava xeque. Resolver o xeque capturando ainda ganha material!`
              : `${f.san} coloca ${ART[p]} no caminho do xeque. Foi um bloqueio!`,
      }
    }
  }
  return { dica: 'Pensa no que o lance muda no tabuleiro.', explicacao: `O melhor lance era ${f.san}.` }
}

export const _pick = pick
