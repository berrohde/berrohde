// Textos dos problemas escritos a partir dos FATOS da posição (nunca de modelos fixos).
// Cada explicação só afirma o que o chess.js confirma; se o tema não bate com a posição, devolve `erro`.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { ART, NOME, coords, sqOf, piecesOf, kingSq, opp, type Pc } from './features.ts'

export interface Revisao {
  explicacao?: string
  dica?: string
  erro?: string
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const lista = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1])
const POR: Record<PieceSymbol, string> = { p: 'pelo peão', n: 'pelo cavalo', b: 'pelo bispo', r: 'pela torre', q: 'pela dama', k: 'pelo rei' }

export function jogar(fen: string, uci: string): { antes: Chess; depois: Chess; mover: Color; san: string; capturada?: PieceSymbol; de: Square; para: Square; peca: PieceSymbol } | null {
  try {
    const antes = new Chess(fen)
    const depois = new Chess(fen)
    const mover = antes.turn()
    const m = depois.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    return { antes, depois, mover, san: m.san, capturada: m.captured, de: m.from, para: m.to, peca: m.piece }
  } catch {
    return null
  }
}

/** Atacantes de `casa` por `cor`, olhando o tabuleiro SEM o rei (para pegar casas "atrás" do rei no xeque). */
function atacantesSemRei(ch: Chess, casa: Square, cor: Color, reiSq: Square): Pc[] {
  const c = new Chess(ch.fen())
  c.remove(reiSq)
  return c.attackers(casa, cor).map((s) => ({ sq: s, type: c.get(s)!.type, color: cor }))
}

const vizinhas = (s: Square): Square[] => {
  const [f, r] = coords(s)
  const out: Square[] = []
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (df || dr) { const q = sqOf(f + df, r + dr); if (q) out.push(q) }
  return out
}

export interface DescMate {
  texto: string
  reiSq: Square
  corredor: boolean
}

const nomeCasas = (qs: Square[]) => lista(qs)

/** Explica por que a posição (já com o xeque-mate dado) é mate: o que fecha cada casa de fuga. */
export function descreverMate(mate: Chess): DescMate | null {
  if (!mate.isCheckmate()) return null
  const vitima = mate.turn()
  const atacante = opp(vitima)
  const rei = kingSq(mate, vitima)
  const proprios: Pc[] = []
  const atacadas: Square[] = []
  const quemAtaca = new Set<PieceSymbol>()
  for (const s of vizinhas(rei)) {
    const p = mate.get(s)
    if (p && p.color === vitima) {
      proprios.push({ sq: s, type: p.type, color: p.color })
      continue
    }
    const atk = atacantesSemRei(mate, s, atacante, rei)
    if (p && p.color === atacante) continue // a peça que dá xeque (ou outra tua colada no rei): tratada abaixo
    if (atk.length) {
      atacadas.push(s)
      atk.forEach((a) => quemAtaca.add(a.type))
    }
  }
  const partes: string[] = []
  if (proprios.length) {
    const soPeoes = proprios.every((p) => p.type === 'p')
    const qs = nomeCasas(proprios.map((p) => p.sq))
    partes.push(`${qs} ${proprios.length === 1 ? 'está ocupada' : 'estão ocupadas'} por ${soPeoes ? (proprios.length === 1 ? 'um peão dele' : 'peões dele') : proprios.length === 1 ? 'uma peça dele' : 'peças dele'}`)
  }
  if (atacadas.length) {
    const quem = lista([...quemAtaca].map((t) => POR[t]))
    const resto = proprios.length > 0 ? 'as outras casas ao redor' : 'todas as casas ao redor'
    partes.push(`${atacadas.length > 4 ? resto : nomeCasas(atacadas)} ${atacadas.length === 1 ? 'está atacada' : 'estão atacadas'} ${quem}`)
  }
  // o rei não pode capturar a peça que dá xeque, se ela estiver ao lado dele e protegida
  const chk = mate.attackers(rei, atacante)
  if (chk.length === 1 && vizinhas(rei).includes(chk[0]!)) {
    const t = mate.get(chk[0]!)!.type
    const fem = t === 'q' || t === 'r'
    const prot = atacantesSemRei(mate, chk[0]!, atacante, rei).filter((x) => x.sq !== chk[0])
    const quem = prot.length ? ` ${lista(prot.map((x) => `${POR[x.type]} em ${x.sq}`))}` : ''
    partes.push(`o rei não pode capturar ${ART[t]} porque ${fem ? 'ela' : 'ele'} está protegid${fem ? 'a' : 'o'}${quem}`)
  }
  const rank = rei[1]
  const corredor = rank === '1' || rank === '8'
  const quase = partes.length ? `: ${partes.join('; ')}` : ''
  return { texto: `O rei em ${rei} não tem para onde ir${quase}.`, reiSq: rei, corredor }
}

/** Quem está dando xeque no mate. */
function xequeadores(mate: Chess): Pc[] {
  const vitima = mate.turn()
  const rei = kingSq(mate, vitima)
  return mate.attackers(rei, opp(vitima)).map((s) => ({ sq: s, type: mate.get(s)!.type, color: opp(vitima) }))
}

const TEMAS_MATE = new Set(['mate1', 'mate-corredor', 'mate-dama', 'mate-torre', 'mate-dama-final', 'mate-torre-final', 'mate-pastor'])
export const ehTemaMate = (t: string) => TEMAS_MATE.has(t)

/** Acha a jogada final do mate (a última da lista, ou — se `mateFinal` — a única jogada que dá mate). */
function posicaoDoMate(fen: string, lances: string[], mateFinal?: boolean): { mate: Chess; ultimoLance: string; san: string; antes: string } | null {
  const c = new Chess(fen)
  let ultimo = ''
  let san = ''
  let antes = fen
  for (const u of lances) {
    antes = c.fen()
    try {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      ultimo = u
      san = m.san
    } catch {
      return null
    }
  }
  if (c.isCheckmate()) return { mate: c, ultimoLance: ultimo, san, antes }
  if (mateFinal) {
    const ms = c.moves({ verbose: true }).filter((m) => {
      const t = new Chess(c.fen())
      t.move(m)
      return t.isCheckmate()
    })
    if (ms.length >= 1) {
      const t = new Chess(c.fen())
      const m = t.move(ms[0]!)
      return { mate: t, ultimoLance: m.from + m.to + (m.promotion ?? ''), san: m.san, antes: c.fen() }
    }
  }
  return null
}

export function explicarMate(tema: string, p: { fen: string; lances: string[]; mateFinal?: boolean }): Revisao {
  const pm = posicaoDoMate(p.fen, p.lances, p.mateFinal)
  if (!pm) return { erro: 'não termina em xeque-mate' }
  const d = descreverMate(pm.mate)!
  const xs = xequeadores(pm.mate)
  const ult = pm.mate.history({ verbose: true }).at(-1)!
  // quantos mates existiam na posição antes do lance final? Se houver mais de um, o jogador pode ter dado outro.
  const antesDoMate = new Chess(pm.antes)
  const nMates = antesDoMate.moves({ verbose: true }).filter((m) => {
    const t = new Chess(antesDoMate.fen())
    t.move(m)
    return t.isCheckmate()
  }).length
  const nome = ult.piece === 'k' ? 'O rei' : cap(ART[ult.piece])
  const abre = nMates > 1 ? `Um dos mates possíveis: ${nome.charAt(0).toLowerCase()}${nome.slice(1)} vai para ${ult.to}` : `${nome} vai para ${ult.to}`
  const cheque = xs.length > 1 ? 'e os dois dão xeque' : ult.piece === xs[0]?.type && ult.to === xs[0]?.sq ? 'e dá xeque' : 'e o xeque vem de outra peça'
  const fim = 'Nada bloqueia o xeque nem captura quem o dá: é xeque-mate!'
  if (tema === 'mate-corredor') {
    const chk = xs.length === 1 ? xs[0]! : null
    if (!d.corredor) return { erro: 'o rei não está na última fileira' }
    if (!chk || !['r', 'q'].includes(chk.type) || chk.sq[1] !== d.reiSq[1]) return { erro: 'o xeque não vem ao longo da última fileira' }
    return {
      explicacao: `${abre} e dá xeque ao longo da última fileira. ${d.texto} Nada bloqueia o xeque nem captura quem o dá: é o mate de corredor!`,
      dica: 'O rei está preso na última fileira. Procura um xeque ao longo dessa fileira, de uma casa onde ninguém consiga bloqueá-lo.',
    }
  }
  return { explicacao: `${abre} ${cheque}. ${d.texto} ${fim}` }
}

// ---------------------------------------------------------------------------------------------
// Demais temas
// ---------------------------------------------------------------------------------------------
import { analyzeMove, hanging, pinsAgainst, VAL } from './features.ts'

const fem = (t: PieceSymbol) => t === 'q' || t === 'r'
const NA = (t: PieceSymbol, sq: Square) => `${ART[t]} em ${sq}`
const POR_EM = (t: PieceSymbol, sq: Square) => `${POR[t]} em ${sq}`
const cravado = (t: PieceSymbol) => (fem(t) ? 'cravada' : 'cravado')
const pron = (t: PieceSymbol) => (fem(t) ? 'ela' : 'ele')
const teu = (t: PieceSymbol) => (fem(t) ? 'Tua' : 'Teu')
const nomeAlvos = (ps: Pc[]) => lista(ps.map((p) => NA(p.type, p.sq)))

interface P {
  explicacao?: string
  fen: string
  lances: string[]
  aceitos?: string[]
  temas: string[]
  erros?: Array<{ lance: string; texto: string }>
  mateFinal?: boolean
}

const MIX = new Set(['checklist', 'garfo', 'descoberto-mix'])

/** Texto verdadeiro para o problema, ou `erro` se a posição não mostra o que o tema promete. */
export function revisarProblema(p: P): Revisao {
  const temas = p.temas.filter((t) => !MIX.has(t))
  const mate = temas.find(ehTemaMate)
  if (temas.includes('defesa-pastor')) return defesaPastor(p)
  if (mate) return explicarMate(mate, p)
  if (['oposicao', 'rei-peao', 'quadrado'].includes(temas[0]!)) return finalPeao(temas[0]!, p)
  const tema = temas[0]!
  const f = analyzeMove(p.fen, p.lances[0]!)
  if (!f) return { erro: 'lance ilegal' }
  const j = jogar(p.fen, p.lances[0]!)!
  const depois = j.depois
  const p0 = j.antes
  const eu = j.mover
  const ele = opp(eu)
  const to = j.para
  const peca = j.peca
  const alvosReais = () => {
    // peças que o lance realmente ameaça: mais valiosas que quem ataca, ou sem defesa
    return piecesOf(depois, ele).filter((x) => {
      if (!depois.attackers(x.sq, eu).includes(to)) return false
      if (x.type === 'k') return true
      const semDefesa = depois.attackers(x.sq, ele).length === 0
      return semDefesa || VAL[x.type] > VAL[peca]
    })
  }
  switch (tema) {
    case 'garfo-cavalo':
    case 'garfo-dama':
    case 'garfo-peao': {
      if (tema === 'garfo-cavalo' && peca !== 'n') return { erro: 'o lance não é de cavalo' }
      if (tema === 'garfo-dama' && peca !== 'q') return { erro: 'o lance não é de dama' }
      if (tema === 'garfo-peao' && peca !== 'p') return { erro: 'o lance não é de peão' }
      const al = alvosReais().filter((x) => x.type !== 'p' || tema === 'garfo-peao')
      if (al.length < 2) return { erro: `ataca só ${al.length} alvo(s) de verdade` }
      // quem dá o garfo não pode ser trocado por uma peça de valor igual ou menor: senão o adversário resolve capturando
      const capturadores = depois.attackers(to, ele).map((q) => VAL[depois.get(q)!.type])
      if (capturadores.some((v) => v <= VAL[peca])) return { erro: 'a peça que dá o garfo pode ser capturada ou trocada' }
      const quem = { 'garfo-cavalo': 'O cavalo pula', 'garfo-dama': 'A dama vai', 'garfo-peao': 'O peão avança' }[tema]
      const rei = al.find((x) => x.type === 'k')
      const outros = al.filter((x) => x.type !== 'k')
      if (rei) {
        if (!outros.length) return { erro: 'só ataca o rei' }
        return { explicacao: `${quem} para ${to}, dá xeque ao rei e ataca ${nomeAlvos(outros)} ao mesmo tempo. O rei precisa sair do xeque, e depois tu captura ${outros.length > 1 ? 'uma das outras peças' : ART[outros[0]!.type]}: é um garfo!` }
      }
      return { explicacao: `${quem} para ${to} e ataca ${nomeAlvos(al)} ao mesmo tempo. O adversário só consegue salvar ${al.length === 2 ? 'uma delas' : 'uma das peças'}: é um garfo!` }
    }
    case 'garfo-xeque': {
      if (!depois.isCheck()) return { erro: 'não dá xeque' }
      const al = alvosReais().filter((x) => x.type !== 'k')
      if (!al.length) return { erro: 'não ataca nenhuma outra peça de verdade' }
      return { explicacao: `${cap(ART[peca])} vai para ${to}: dá xeque ao rei e ao mesmo tempo ataca ${nomeAlvos(al)}. O rei precisa sair do xeque, e depois tu captura a outra peça: é um garfo com xeque!` }
    }
    case 'pendurada': {
      if (!j.capturada) return { erro: 'não é captura' }
      const defendida = depois.attackers(to, ele).length > 0
      const antesDef = p0.attackers(to, ele).filter((s) => s !== to).length
      if (defendida || antesDef > 0) return { erro: 'a peça capturada tinha defesa' }
      return { explicacao: `${cap(NA(j.capturada, to))} estava sem proteção: nenhuma peça do adversário podia recapturar. ${j.san} ganha a peça de graça!` }
    }
    case 'troca-boa': {
      if (!j.capturada) return { erro: 'não é captura' }
      if (VAL[j.capturada] <= VAL[peca]) return { erro: 'a captura não ganha valor' }
      return { explicacao: `${cap(ART[peca])} (vale ${VAL[peca]}) captura ${ART[j.capturada]} (vale ${VAL[j.capturada]}). Mesmo que o adversário recapture, tu sai ganhando material nessa troca.` }
    }
    case 'proteger': {
      const antes = hanging(p0, eu)
      if (!antes.length) return { erro: 'nenhuma peça tua estava em perigo' }
      const depoisH = hanging(depois, eu)
      const salvas = antes.filter((h) => !depoisH.some((q) => q.sq === h.sq || (h.sq === j.de && q.sq === to)))
      if (!salvas.length) return { erro: 'o lance não salva a peça em perigo' }
      const h = salvas[0]!
      const como = j.capturada && p0.attackers(h.sq, ele).includes(to) ? 'captura quem a ameaçava' : h.sq === j.de ? 'tira a peça do ataque' : 'protege a peça'
      return { explicacao: `${cap(NA(h.type, h.sq))} estava em perigo: o adversário podia capturá-la. ${j.san} ${como}, sem criar outro problema.` }
    }
    case 'cravada-absoluta':
    case 'cravada-relativa':
    case 'cravada-criar': {
      const pins = pinsAgainst(depois, ele).filter((x) => x.pinner.sq === to)
      if (!pins.length) return { erro: 'o lance não cria cravada' }
      const pin = pins.sort((a, b) => Number(b.absolute) - Number(a.absolute))[0]!
      if (tema === 'cravada-absoluta' && !pin.absolute) return { erro: 'a cravada não é absoluta' }
      if (tema === 'cravada-relativa' && pin.absolute) return { erro: 'a cravada é absoluta, não relativa' }
      return pin.absolute
        ? { explicacao: `${cap(ART[peca])} vai para ${to} e crava ${NA(pin.pinned.type, pin.pinned.sq)}: ${fem(pin.pinned.type) ? 'ela' : 'ele'} não pode sair, porque o rei ficaria em xeque. É uma cravada absoluta!` }
        : { explicacao: `${cap(ART[peca])} vai para ${to} e crava ${NA(pin.pinned.type, pin.pinned.sq)} contra ${NA(pin.behind.type, pin.behind.sq)}. Se ${fem(pin.pinned.type) ? 'ela' : 'ele'} sair, tu captura a peça de trás. É uma cravada relativa!` }
    }
    case 'cravada-explorar': {
      const pins = pinsAgainst(p0, ele)
      const pin = pins.find((x) => x.pinned.sq === to) ?? pins.find((x) => depois.attackers(x.pinned.sq, eu).includes(to))
      if (!pin) return { erro: 'não aproveita nenhuma cravada' }
      const base = `${cap(NA(pin.pinned.type, pin.pinned.sq))} está ${cravado(pin.pinned.type)} ${POR_EM(pin.pinner.type, pin.pinner.sq)} e ${pin.absolute ? 'não pode sair da frente do rei' : 'não pode sair sem deixar a peça de trás ser capturada'}.`
      return { explicacao: `${base} ${pin.pinned.sq === to ? `${j.san} captura a peça que não podia se mexer` : `${j.san} ataca ${ART[pin.pinned.type]}, que não tem como fugir`}.` }
    }
    case 'cravada-escapar': {
      const pins = pinsAgainst(p0, eu)
      const depoisKeys = pinsAgainst(depois, eu).map((x) => x.pinned.sq + x.pinner.sq)
      const pin = pins.find((x) => !depoisKeys.includes(x.pinned.sq + x.pinner.sq) && j.de !== x.pinned.sq)
      if (!pin) return { erro: 'não desfaz nenhuma cravada' }
      return { explicacao: `${teu(pin.pinned.type)} ${NOME[pin.pinned.type]} em ${pin.pinned.sq} estava ${cravado(pin.pinned.type)} ${POR_EM(pin.pinner.type, pin.pinner.sq)}. ${j.san} desfaz a cravada e ${pron(pin.pinned.type)} volta a ficar livre.` }
    }
    case 'xeque-duplo': {
      const n = depois.isCheck() ? depois.attackers(kingSq(depois, ele), eu).length : 0
      if (n < 2) return { erro: 'não é xeque duplo' }
      return { explicacao: `${j.san} dá dois xeques ao mesmo tempo: o da peça que se moveu e o da peça que ficou com a linha aberta. Não dá para bloquear dois xeques de uma vez: o rei é obrigado a se mover. É um xeque duplo!` }
    }
    case 'xeque-descoberto': {
      if (!depois.isCheck()) return { erro: 'não dá xeque' }
      const chk = depois.attackers(kingSq(depois, ele), eu)
      if (chk.includes(to) && chk.length === 1) return { erro: 'o xeque vem da peça que se moveu' }
      const outra = chk.find((s) => s !== to)!
      const alvos = alvosReais().filter((x) => x.type !== 'k' && x.sq !== (j.capturada ? to : ''))
      const ext: string[] = []
      if (j.capturada) ext.push(`captura ${ART[j.capturada]}`)
      if (alvos.length) ext.push(`ataca ${nomeAlvos(alvos)}`)
      const extra = ext.length ? ` e ${lista(ext)}` : ''
      return { explicacao: `${cap(ART[peca])} sai de ${j.de}${extra}, e isso abre a linha d${fem(depois.get(outra)!.type) ? 'a' : 'o'} ${NOME[depois.get(outra)!.type]} em ${outra}, que dá xeque. O adversário precisa responder ao xeque. É um xeque descoberto!` }
    }
    case 'descoberto': {
      const d = f.discovered[0]
      if (!d) return { erro: 'não abre nenhuma linha com ataque novo' }
      const proprio: string[] = []
      if (j.capturada) proprio.push(`captura ${ART[j.capturada]}`)
      if (depois.isCheck()) proprio.push('dá xeque')
      const alvos = alvosReais().filter((x) => x.type !== 'k' && x.sq !== d.target.sq)
      if (alvos.length) proprio.push(`ataca ${nomeAlvos(alvos)}`)
      const abre = proprio.length ? `${cap(ART[peca])} sai de ${j.de} e ${lista(proprio)}. Ao sair, ` : `${cap(ART[peca])} sai de ${j.de} e `
      return { explicacao: `${abre}abre a linha d${fem(d.slider.type) ? 'a' : 'o'} ${NOME[d.slider.type]} em ${d.slider.sq}, que passa a atacar ${NA(d.target.type, d.target.sq)}.${proprio.length ? ' São duas ameaças de uma vez' : ' O ataque vem da peça de trás'}: é um ataque descoberto!` }
    }
    case 'centro': {
      if (peca !== 'p' || !['d4', 'e4', 'd5', 'e5'].includes(to)) return { erro: 'não é peão para d4/e4/d5/e5' }
      return { explicacao: `${j.san} põe um peão no centro. Peões no centro dão espaço e abrem caminho para o bispo e a dama.` }
    }
    case 'desenvolver': {
      if (!f.develops) return { erro: 'não é cavalo/bispo saindo da fileira de trás' }
      return { explicacao: `${j.san} desenvolve ${ART[peca]}: tira da fileira de trás e coloca em ${to}, onde participa do jogo. Quem desenvolve primeiro ataca primeiro!` }
    }
    case 'roque': {
      if (!f.castle) return { erro: 'não é roque' }
      return { explicacao: `${j.san} é o roque: o rei vai para um canto protegido pelos peões e a torre entra no jogo, tudo em um só lance.` }
    }
    case 'dama-cedo': {
      const dama = piecesOf(p0, ele).find((x) => x.type === 'q')
      if (!dama || !depois.attackers(dama.sq, eu).includes(to)) return { erro: 'o lance não ataca a dama' }
      if (peca === 'q' || peca === 'k') return { erro: 'quem ataca a dama não é uma peça menor' }
      const dev = f.develops ? ` e ainda desenvolve ${ART[peca]}` : ''
      return { explicacao: `${j.san} ataca a dama do adversário${dev}. Ele perde tempo para salvá-la, e tu segue jogando bem.` }
    }
    case 'xeque-resposta': {
      if (!p0.isCheck()) return { erro: 'tu não estavas em xeque' }
      const tipo = peca === 'k' && !j.capturada ? 'fuga' : j.capturada ? 'captura' : 'bloqueio'
      return {
        explicacao:
          tipo === 'fuga'
            ? `O rei foge para ${to}, uma casa que nenhuma peça inimiga ataca.`
            : tipo === 'captura'
              ? `${j.san} captura a peça que dava xeque e resolve a ameaça.`
              : `${j.san} coloca ${ART[peca]} no caminho do xeque. Foi um bloqueio!`,
      }
    }
    case 'isca':
    case 'armadilha': {
      const err = p.erros?.[0]
      if (!err) return { erro: 'sem o lance-isca' }
      const c = jogar(p.fen, err.lance)
      if (!c || !c.capturada) return { erro: 'a isca não é uma captura' }
      const recap = c.depois.attackers(c.para, opp(c.mover)).length > 0
      if (!recap) return { erro: 'a peça que captura a isca não pode ser recapturada' }
      return { explicacao: `Capturar com ${c.san} parecia ganhar material, mas a peça seria capturada logo depois: era uma isca! O melhor lance era ${j.san}.` }
    }
    default:
      return {}
  }
}

function defesaPastor(p: P): Revisao {
  const c = new Chess(p.fen)
  const eu = c.turn()
  const ele = opp(eu)
  const alvo: Square = eu === 'b' ? 'f7' : 'f2'
  const atk = c.attackers(alvo, ele).map((s) => c.get(s)!.type)
  const def = c.attackers(alvo, eu).map((s) => c.get(s)!.type)
  if (!atk.includes('q') || !atk.includes('b')) return { erro: `${alvo} não é atacada por dama e bispo` }
  if (def.some((t) => t !== 'k')) return { erro: `${alvo} já tem defensor além do rei` }
  const j = jogar(p.fen, p.lances[0]!)
  if (!j) return { erro: 'lance ilegal' }
  const sobra = j.depois.moves({ verbose: true }).length
  void sobra
  const depoisPeca = j.depois.attackers(alvo, eu).filter((s) => j.depois.get(s)?.type !== 'k').length
  const dama = piecesOf(j.depois, ele).find((x) => x.type === 'q')
  const atacaDama = !!dama && j.depois.attackers(dama.sq, eu).includes(j.para)
  const como = depoisPeca > 0 ? `${j.san} põe mais uma peça para defender ${alvo}` : atacaDama ? `${j.san} ataca a dama e ganha tempo` : `${j.san} impede o mate`
  for (const e of p.erros ?? []) {
    const m = jogar(p.fen, e.lance)
    if (!m) return { erro: `erro listado ilegal: ${e.lance}` }
    const mm = m.depois.moves({ verbose: true }).some((x) => { const t = new Chess(m.depois.fen()); t.move(x); return t.isCheckmate() })
    if (!mm) return { erro: `depois de ${m.san} não há mate em 1, mas o texto diz que há` }
  }
  return { explicacao: `A dama e o bispo miram em ${alvo}, e só o rei defende. ${como}, então o mate do pastor não acontece.` }
}

const cheb = (a: Square, b: Square) => Math.max(Math.abs(coords(a)[0] - coords(b)[0]), Math.abs(coords(a)[1] - coords(b)[1]))

/** Finais de rei e peão (peão branco): texto só com o que dá para conferir na posição. */
function finalPeao(tema: string, p: P): Revisao {
  const j = jogar(p.fen, p.lances[0]!)
  if (!j) return { erro: 'lance ilegal' }
  const d = j.depois
  const peoes = piecesOf(d, 'w').filter((x) => x.type === 'p')
  if (peoes.length !== 1) return { erro: 'precisa de exatamente um peão branco' }
  const peao = peoes[0]!
  const reiB = kingSq(d, 'b')
  const reiW = kingSq(d, 'w')
  const antes = p.explicacao ?? ''
  const outro = /Outros lances, como ([^,]+),/.exec(antes)?.[1]
  const fraseOutro = (fim: string) => (outro ? ` Outros lances, como ${outro}, ${fim}` : '')
  const um = p.aceitos?.length ? 'é um dos lances que mantêm a vitória' : 'é o lance que mantém a vitória'
  if (tema === 'oposicao') {
    if (j.peca !== 'k') return { erro: 'não é lance de rei' }
    const [fw, rw] = coords(reiW)
    const [fb, rb] = coords(reiB)
    const oposicao = (fw === fb && Math.abs(rw - rb) === 2) || (rw === rb && Math.abs(fw - fb) === 2)
    const frente = rw > coords(peao.sq)[1] && Math.abs(fw - coords(peao.sq)[0]) <= 1
    const fato = oposicao
      ? 'Teu rei fica em oposição ao rei preto: os dois reis ficam frente a frente, com uma casa no meio, e quem tem de mover é o preto.'
      : frente
        ? 'Teu rei vai para a frente do peão, de onde pode abrir caminho até a promoção.'
        : 'Teu rei se aproxima do peão e mantém o controle das casas importantes.'
    return { explicacao: `${j.san} ${um}. ${fato}${fraseOutro('deixam o rei preto segurar o empate.')}`.replace('  ', ' ') }
  }
  if (tema === 'rei-peao') {
    if (j.peca !== 'p') return { erro: 'não é lance de peão' }
    const frente = coords(reiW)[1] > coords(peao.sq)[1] && Math.abs(coords(reiW)[0] - coords(peao.sq)[0]) <= 1
    const promo: Square = (peao.sq[0] + '8') as Square
    const nResta = 8 - Number(peao.sq[1])
    const fora = cheb(reiB, promo) > nResta
    const fato = frente ? 'Teu rei está na frente do peão, então é a hora de empurrar.' : fora ? 'O rei preto fica longe demais para alcançar o peão.' : 'Empurrar o peão agora é o que vence.'
    return { explicacao: `${j.san} ${um}. ${fato}${fraseOutro('deixam escapar a vitória.')}`.replace('  ', ' ') }
  }
  // quadrado: pretas jogam; o rei preto precisa entrar no "quadrado" do peão
  if (j.peca !== 'k') return { erro: 'não é lance de rei' }
  const promo: Square = (peao.sq[0] + '8') as Square
  const rankEf = Number(peao.sq[1]) === 2 ? 3 : Number(peao.sq[1])
  const n = 8 - rankEf
  const dist = cheb(reiB, promo)
  if (dist > n) return { erro: `o rei preto fica fora do quadrado (a ${dist} casas, o peão precisa de ${n})` }
  return {
    explicacao: `${j.san} leva o rei preto para dentro do "quadrado" do peão: ele fica a ${dist} ${dist === 1 ? 'casa' : 'casas'} de ${promo}, e o peão ainda precisa de ${n} ${n === 1 ? 'lance' : 'lances'}. Assim o rei alcança o peão a tempo.`,
    dica: `Imagina o quadrado que o peão forma até a oitava fileira (o peão precisa de ${n} ${n === 1 ? 'lance' : 'lances'} para promover). O teu rei consegue entrar nele?`,
  }
}
