// Detectores de temas táticos usando só chess.js. O Stockfish confirma depois (generate.ts).
import { Chess, type Square, type PieceSymbol, type Color, type Move } from 'chess.js'

export const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
export const NOME: Record<PieceSymbol, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' }
export const ART: Record<PieceSymbol, string> = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' }
export const ARTM: Record<PieceSymbol, string> = { p: 'um peão', n: 'um cavalo', b: 'um bispo', r: 'uma torre', q: 'uma dama', k: 'o rei' }

const FILES = 'abcdefgh'
export const coords = (s: Square): [number, number] => [s.charCodeAt(0) - 97, Number(s[1]) - 1]
export const sqOf = (f: number, r: number): Square | null =>
  f < 0 || f > 7 || r < 0 || r > 7 ? null : ((FILES[f] as string) + (r + 1)) as Square
const DIAG: Array<[number, number]> = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const ORTH: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w')

export interface Pc {
  sq: Square
  type: PieceSymbol
  color: Color
}

export function piecesOf(ch: Chess, color?: Color): Pc[] {
  const out: Pc[] = []
  for (const row of ch.board())
    for (const p of row) if (p && (!color || p.color === color)) out.push({ sq: p.square, type: p.type, color: p.color })
  return out
}
export function kingSq(ch: Chess, color: Color): Square {
  return piecesOf(ch, color).find((p) => p.type === 'k')!.sq
}

/** Peças encontradas, em ordem, ao andar numa direção a partir de `from`. */
function walk(ch: Chess, from: Square, d: [number, number], max = 2): Pc[] {
  const [f0, r0] = coords(from)
  const found: Pc[] = []
  for (let i = 1; i < 8 && found.length < max; i++) {
    const s = sqOf(f0 + d[0] * i, r0 + d[1] * i)
    if (!s) break
    const p = ch.get(s)
    if (p) found.push({ sq: s, type: p.type, color: p.color })
  }
  return found
}
const dirsOf = (t: PieceSymbol) => (t === 'b' ? DIAG : t === 'r' ? ORTH : t === 'q' ? [...DIAG, ...ORTH] : [])

export interface Pin {
  pinned: Pc
  pinner: Pc
  behind: Pc
  absolute: boolean
}
/** Peças de `victim` cravadas por sliders adversários. */
export function pinsAgainst(ch: Chess, victim: Color): Pin[] {
  const pins: Pin[] = []
  for (const s of piecesOf(ch, opp(victim))) {
    for (const d of dirsOf(s.type)) {
      const [x, y] = walk(ch, s.sq, d, 2)
      if (!x || !y || x.color !== victim || y.color !== victim || x.type === 'k') continue
      if (y.type === 'k') pins.push({ pinned: x, pinner: s, behind: y, absolute: true })
      else if (VAL[y.type] > VAL[x.type]) pins.push({ pinned: x, pinner: s, behind: y, absolute: false })
    }
  }
  return pins
}

const isTarget = (t: PieceSymbol) => t === 'k' || VAL[t] >= 3

/** Peças inimigas importantes (valor ≥3 ou rei) atacadas por uma peça específica. */
export function targetsOf(ch: Chess, sq: Square, color: Color): Pc[] {
  return piecesOf(ch, opp(color)).filter((p) => isTarget(p.type) && ch.attackers(p.sq, color).includes(sq))
}

/** Peças de `color` que estão "penduradas": atacadas e sem defesa suficiente. */
export function hanging(ch: Chess, color: Color): Pc[] {
  const out: Pc[] = []
  for (const p of piecesOf(ch, color)) {
    if (p.type === 'k' || p.type === 'p') continue
    const att = ch.attackers(p.sq, opp(color))
    if (!att.length) continue
    const def = ch.attackers(p.sq, color).length
    const minAtt = Math.min(...att.map((s) => VAL[ch.get(s)!.type]))
    if (def === 0 || minAtt < VAL[p.type]) out.push(p)
  }
  return out
}

export interface Features {
  move: Move
  uci: string
  san: string
  us: Color
  them: Color
  piece: PieceSymbol
  captured: PieceSymbol | undefined
  isMate: boolean
  isCheck: boolean
  nCheckers: number
  forkTargets: Pc[]
  moverSafe: boolean
  moverAttackedBy: number
  capturedFree: boolean
  discovered: Array<{ slider: Pc; target: Pc }>
  pinsCreated: Pin[]
  exploitsPin: Pin | null
  escapesPin: Pin | null
  savesPiece: Pc[]
  hangingBefore: Pc[]
  hangingAfter: Pc[]
  castle: boolean
  develops: boolean
  centralPawn: boolean
  attacksQueen: boolean
  tradeUp: boolean
  poisoned: boolean
}

export function analyzeMove(fen: string, uci: string): Features | null {
  const before = new Chess(fen)
  const after = new Chess(fen)
  let mv: Move
  try {
    mv = after.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
  const us = mv.color
  const them = opp(us)
  const to = mv.to
  const hangB = hanging(before, us)
  const hangA = hanging(after, us)
  const attackersOnMover = after.attackers(to, them)
  const defenders = after.attackers(to, us)
  const minAtt = attackersOnMover.length ? Math.min(...attackersOnMover.map((s) => VAL[after.get(s)!.type])) : 99
  const moverSafe = attackersOnMover.length === 0 || (mv.piece !== 'k' && defenders.length > 0 && minAtt >= VAL[mv.piece])
  const ksqThem = kingSq(after, them)
  const nCheckers = after.isCheck() ? after.attackers(ksqThem, us).length : 0

  // ataques descobertos: sliders amigos (que não são o lance) passam a atacar alvos novos
  const discovered: Features['discovered'] = []
  for (const s of piecesOf(before, us)) {
    if (s.sq === mv.from || !dirsOf(s.type).length) continue
    const prev = new Set(targetsOf(before, s.sq, us).map((p) => p.sq))
    const sNow = after.get(s.sq)
    if (!sNow) continue
    for (const t of targetsOf(after, s.sq, us)) if (!prev.has(t.sq) && t.sq !== to) discovered.push({ slider: s, target: t })
  }

  // cravadas novas criadas pelo lance
  const pinsBeforeThem = pinsAgainst(before, them)
  const pinsAfterThem = pinsAgainst(after, them)
  const key = (p: Pin) => `${p.pinned.sq}${p.pinner.sq}`
  const prevKeys = new Set(pinsBeforeThem.map(key))
  const pinsCreated = pinsAfterThem.filter((p) => !prevKeys.has(key(p)) && p.pinner.sq === to)

  // aproveitar cravada: captura ou ataca a peça cravada com algo menos valioso/que ganha
  let exploitsPin: Pin | null = null
  for (const p of pinsBeforeThem) {
    if (p.pinned.sq === to) exploitsPin = p
    else if (after.attackers(p.pinned.sq, us).includes(to) && !before.attackers(p.pinned.sq, us).includes(mv.from) && VAL[mv.piece] < VAL[p.pinned.type] + 1 && p.pinner.sq !== to)
      exploitsPin = p
  }

  // escapar de cravada
  const ownPinsBefore = pinsAgainst(before, us)
  const ownPinsAfter = new Set(pinsAgainst(after, us).map(key))
  let escapesPin: Pin | null = null
  for (const p of ownPinsBefore) if (!ownPinsAfter.has(key(p)) && mv.from !== p.pinned.sq) escapesPin = p

  const homeRank = us === 'w' ? '1' : '8'
  const centralSquares = ['e4', 'd4', 'e5', 'd5']
  return {
    move: mv,
    uci,
    san: mv.san,
    us,
    them,
    piece: mv.piece,
    captured: mv.captured,
    isMate: after.isCheckmate(),
    isCheck: after.isCheck(),
    nCheckers,
    forkTargets: targetsOf(after, to, us),
    moverSafe,
    moverAttackedBy: attackersOnMover.length,
    capturedFree: !!mv.captured && attackersOnMover.length === 0,
    discovered,
    pinsCreated,
    exploitsPin,
    escapesPin,
    savesPiece: hangB.filter((p) => !hangA.some((q) => q.sq === p.sq || q.sq === (p.sq === mv.from ? to : '')) ),
    hangingBefore: hangB,
    hangingAfter: hangA,
    castle: mv.isKingsideCastle() || mv.isQueensideCastle(),
    develops: (mv.piece === 'n' || mv.piece === 'b') && mv.from[1] === homeRank && to[1] !== homeRank && !mv.captured,
    centralPawn: mv.piece === 'p' && centralSquares.includes(to) && !mv.captured,
    attacksQueen: piecesOf(after, them).some((p) => p.type === 'q' && after.attackers(p.sq, us).includes(to)) && mv.piece !== 'q',
    tradeUp: !!mv.captured && mv.piece !== 'k' && VAL[mv.captured] > VAL[mv.piece] && attackersOnMover.length > 0,
    poisoned: !!mv.captured && mv.piece !== 'k' && attackersOnMover.length > 0 && minAtt < VAL[mv.piece] && VAL[mv.captured] < VAL[mv.piece],
  }
}

export function legalUci(fen: string): string[] {
  return new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))
}
export { opp }
