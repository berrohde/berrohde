// Gera os problemas táticos (caps 1–6) a partir do pool, verificando TODOS com chess.js + Stockfish.
// Uso: npm run gen:problems
import { Chess } from 'chess.js'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { NodeEngine, type PvInfo } from '../engine.ts'
import { analyzeMove, legalUci, piecesOf, type Features } from './features.ts'
import { textoPara } from './text.ts'
import { revisarProblema } from './revisar.ts'
import { mulberry32 } from './rng.ts'
import type { Problema } from './types.ts'

interface Entry { fen: string; ply: number }
interface Quota { chapter: number; tema: string; alvo: number; maxPly?: number; minPly?: number; kind: 'tatico' | 'mate' | 'suave' | 'xeque' | 'isca' | 'tema' }

const ALL_Q: Quota[] = [
  { chapter: 1, tema: 'pendurada', alvo: 14, kind: 'tatico', minPly: 8 },
  { chapter: 1, tema: 'troca-boa', alvo: 11, kind: 'tatico', minPly: 8 },
  { chapter: 1, tema: 'proteger', alvo: 12, kind: 'suave', minPly: 8 },
  { chapter: 1, tema: 'isca', alvo: 10, kind: 'isca', minPly: 8 },
  { chapter: 2, tema: 'xeque-resposta', alvo: 10, kind: 'xeque' },
  { chapter: 2, tema: 'mate-corredor', alvo: 10, kind: 'mate' },
  { chapter: 2, tema: 'mate-dama', alvo: 10, kind: 'mate' },
  { chapter: 2, tema: 'mate-torre', alvo: 10, kind: 'mate' },
  { chapter: 2, tema: 'mate1', alvo: 8, kind: 'mate' },
  { chapter: 3, tema: 'garfo-cavalo', alvo: 12, kind: 'tatico', minPly: 8 },
  { chapter: 3, tema: 'garfo-peao', alvo: 8, kind: 'tatico', minPly: 8 },
  { chapter: 3, tema: 'garfo-dama', alvo: 10, kind: 'tatico', minPly: 8 },
  { chapter: 3, tema: 'garfo-xeque', alvo: 10, kind: 'tatico', minPly: 8 },
  { chapter: 4, tema: 'cravada-absoluta', alvo: 9, kind: 'tatico', minPly: 8 },
  { chapter: 4, tema: 'cravada-relativa', alvo: 9, kind: 'tatico', minPly: 8 },
  { chapter: 4, tema: 'cravada-explorar', alvo: 10, kind: 'tatico', minPly: 8 },
  { chapter: 4, tema: 'cravada-escapar', alvo: 10, kind: 'suave', minPly: 8 },
  { chapter: 5, tema: 'descoberto', alvo: 12, kind: 'tatico', minPly: 8 },
  { chapter: 5, tema: 'xeque-descoberto', alvo: 10, kind: 'tatico', minPly: 8 },
  { chapter: 5, tema: 'xeque-duplo', alvo: 8, kind: 'tatico', minPly: 8 },
  { chapter: 6, tema: 'centro', alvo: 8, kind: 'tema', maxPly: 4 },
  { chapter: 6, tema: 'desenvolver', alvo: 12, kind: 'tema', maxPly: 12, minPly: 2 },
  { chapter: 6, tema: 'roque', alvo: 10, kind: 'tema', maxPly: 18, minPly: 6 },
  { chapter: 6, tema: 'armadilha', alvo: 8, kind: 'isca', maxPly: 20, minPly: 4 },
  { chapter: 6, tema: 'dama-cedo', alvo: 8, kind: 'tema', maxPly: 16, minPly: 3 },
]

const chArg = (process.argv.find((a) => a.startsWith('--ch=')) ?? '--ch=1,2,3,4,5,6').slice(5).split(',').map(Number)
// --bump=tema:N,tema:N  aumenta a meta de certos temas (gera arquivo tatico-<caps>-bump.json; só esses temas)
const bump = Object.fromEntries(((process.argv.find((a) => a.startsWith('--bump=')) ?? '--bump=').slice(7).split(',').filter(Boolean)).map((x) => [x.split(':')[0]!, Number(x.split(':')[1])]))
const isBump = Object.keys(bump).length > 0
const Q = ALL_Q.filter((q) => chArg.includes(q.chapter) && (!isBump || q.tema in bump)).map((q) => (q.tema in bump ? { ...q, alvo: bump[q.tema]! } : q))
const seed = Number((process.argv.find((a) => a.startsWith('--seed=')) ?? '--seed=20260101').slice(7))
// --idbase=N: os ids novos começam em N+1 (para somar aos problemas que já existem sem sobrescrever)
const idBase = Number((process.argv.find((a) => a.startsWith('--idbase=')) ?? '--idbase=0').slice(9))
const rnd = mulberry32(seed)
const pool: Entry[] = JSON.parse(readFileSync('tools/cache/pool.json', 'utf8'))
for (let i = pool.length - 1; i > 0; i--) {
  const j = Math.floor(rnd() * (i + 1))
  ;[pool[i], pool[j]] = [pool[j]!, pool[i]!]
}

/** Quais temas um lance "merece"? (pré-filtro barato, sem engine) */
function tagsOf(f: Features, ply: number, inCheckBefore: boolean): string[] {
  const t: string[] = []
  if (f.isMate) {
    t.push('mate1')
    if (f.piece === 'q') t.push('mate-dama')
    if (f.piece === 'r') t.push('mate-torre')
    const kr = f.move.to[1]
    const ksq = piecesOf(new Chess(f.move.before), f.them).find((p) => p.type === 'k')!.sq
    if ((ksq[1] === '1' || ksq[1] === '8') && (f.piece === 'r' || f.piece === 'q') && kr === ksq[1]) t.push('mate-corredor')
    return t
  }
  if (inCheckBefore) t.push('xeque-resposta')
  const nonPawnForks = f.forkTargets.length >= 2
  if (f.piece === 'n' && nonPawnForks && f.moverSafe) t.push('garfo-cavalo')
  if (f.piece === 'p' && nonPawnForks && f.moverSafe && !f.captured) t.push('garfo-peao')
  if (f.piece === 'q' && f.forkTargets.filter((x) => x.type !== 'k' && x.type !== 'p').length >= 2 && f.moverSafe && f.forkTargets.every((x) => x.type === 'k' || x.type === 'q' || x.type === 'r' || x.type === 'b' || x.type === 'n'))
    t.push('garfo-dama')
  if (f.isCheck && f.forkTargets.some((x) => x.type !== 'k') && f.moverSafe && f.nCheckers === 1) t.push('garfo-xeque')
  for (const p of f.pinsCreated) if (f.moverSafe) t.push(p.absolute ? 'cravada-absoluta' : 'cravada-relativa')
  if (f.exploitsPin) t.push('cravada-explorar')
  if (f.escapesPin) t.push('cravada-escapar')
  if (f.nCheckers >= 2) t.push('xeque-duplo')
  if (f.isCheck && f.nCheckers === 1 && !f.move.after.includes('x') && f.discovered.length === 0) {
    // xeque descoberto: o xeque não vem da peça que moveu
    const chess = new Chess(f.move.after)
    const ksq = piecesOf(chess, f.them).find((p) => p.type === 'k')!.sq
    if (!chess.attackers(ksq, f.us).includes(f.move.to)) t.push('xeque-descoberto')
  } else if (f.isCheck && f.nCheckers === 1) {
    const chess = new Chess(f.move.after)
    const ksq = piecesOf(chess, f.them).find((p) => p.type === 'k')!.sq
    if (!chess.attackers(ksq, f.us).includes(f.move.to)) t.push('xeque-descoberto')
  }
  if (f.discovered.some((d) => d.target.type !== 'k') && !f.isCheck) t.push('descoberto')
  if (f.capturedFree && f.captured && f.captured !== 'p') t.push('pendurada')
  if (f.tradeUp) t.push('troca-boa')
  if (f.savesPiece.length > 0) t.push('proteger')
  if (ply <= 18 && f.centralPawn) t.push('centro')
  if (ply <= 14 && f.develops) t.push('desenvolver')
  if (f.castle) t.push('roque')
  if (f.attacksQueen && (f.piece === 'n' || f.piece === 'b' || f.piece === 'p') && f.moverSafe) t.push('dama-cedo')
  return t
}


const engine = new NodeEngine('lite-single')

function verify(quota: Quota, cand: Features, all: Map<string, Features>, pv: PvInfo[]) {
  if (pv.length < 2) return null
  const best = pv[0]!
  const mine = pv.find((p) => p.move === cand.uci)
  if (!mine || mine.cp < best.cp - 40) return null
  let accepted: string[]
  if (quota.kind === 'tema') {
    const themeMoves = new Set([...all.values()].filter((f) => tagsOf(f, 10, false).includes(quota.tema)).map((f) => f.uci))
    if (Math.abs(best.cp) > 200) return null
    accepted = pv.filter((p) => p.cp >= best.cp - 50 && themeMoves.has(p.move)).map((p) => p.move)
    if (accepted.length < 1 || accepted.length > 6 || !accepted.includes(cand.uci)) return null
    // precisa haver lances claramente ruins também (senão o problema não ensina nada)
    if (pv.filter((p) => p.cp < best.cp - 100).length < 2) return null
    return { accepted, pv, best }
  }
  if (quota.kind === 'mate') {
    accepted = [...all.values()].filter((f) => f.isMate).map((f) => f.uci)
    if (accepted.length > 3) return null
  } else {
    const margin = quota.kind === 'suave' || quota.kind === 'xeque' ? 60 : 60
    accepted = pv.filter((p) => p.cp >= best.cp - margin).map((p) => p.move)
    const maxAcc = quota.kind === 'suave' || quota.kind === 'xeque' || quota.kind === 'isca' ? 4 : 2
    if (accepted.length > maxAcc || !accepted.includes(cand.uci)) return null
    const next = pv[accepted.length]
    const gap = quota.kind === 'suave' || quota.kind === 'xeque' ? 110 : 150
    if (next && next.cp > best.cp - gap) return null
    // valor mínimo da posição
    if (quota.kind === 'tatico' && best.cp < 180) return null
    if (quota.kind === 'suave' && quota.chapter !== 6 && best.cp < -60) return null
    if (quota.chapter === 6 && Math.abs(best.cp) > 150) return null
  }
  return { accepted, pv, best }
}

function rating(fen: string, tema: string, nAccepted: number): number {
  const n = piecesOf(new Chess(fen)).length
  const base: Record<string, number> = { pendurada: 420, 'troca-boa': 560, proteger: 500, isca: 640, mate1: 480, 'mate-corredor': 470, 'mate-dama': 500, 'mate-torre': 480, 'xeque-resposta': 430, 'garfo-cavalo': 560, 'garfo-peao': 600, 'garfo-dama': 640, 'garfo-xeque': 680, 'cravada-absoluta': 600, 'cravada-relativa': 680, 'cravada-explorar': 700, 'cravada-escapar': 700, descoberto: 680, 'xeque-descoberto': 700, 'xeque-duplo': 720, centro: 400, desenvolver: 420, roque: 440, armadilha: 620, 'dama-cedo': 560 }
  return Math.min(1000, Math.max(400, Math.round(((base[tema] ?? 550) + n * 6 + (nAccepted > 1 ? -20 : 0)) / 10) * 10))
}

async function main() {
  await engine.init({ Hash: 64 })
  const out = new Map<string, Problema[]>() // tema -> problemas
  const seen = new Set<string>()
  const salvar = () => {
    const porTema: Record<string, Problema[]> = {}
    for (const [t, ps] of out) porTema[t] = ps
    writeFileSync(`tools/cache/tatico-${chArg.join('')}${isBump ? '-bump' : ''}${idBase ? `-${idBase}` : ''}.json`, JSON.stringify(porTema, null, 1))
  }
  const pending = new Set(Q.map((q) => q.tema))
  const count = (tema: string) => out.get(tema)?.length ?? 0
  let scanned = 0
  for (const entry of pool) {
    if (!pending.size) break
    scanned++
    if (scanned % 500 === 0) salvar()
    if (scanned % 1500 === 0) console.log(`varridas ${scanned}; faltam:`, [...pending].map((t) => `${t}:${Q.find((q) => q.tema === t)!.alvo - count(t)}`).join(' '))
    const chess = new Chess(entry.fen)
    if (chess.isGameOver()) continue
    const inCheck = chess.inCheck()
    const nPieces = piecesOf(chess).length
    if (nPieces < 8) continue
    const feats = new Map<string, Features>()
    const byTema = new Map<string, Features[]>()
    for (const uci of legalUci(entry.fen)) {
      const f = analyzeMove(entry.fen, uci)
      if (!f) continue
      feats.set(uci, f)
      for (const t of tagsOf(f, entry.ply, inCheck)) {
        if (!byTema.has(t)) byTema.set(t, [])
        byTema.get(t)!.push(f)
      }
    }
    // isca: existe captura "venenosa"?
    const poisons = [...feats.values()].filter((f) => f.poisoned)
    const legalAll = legalUci(entry.fen)
    let pvCache: PvInfo[] | null = null
    const getPv = async () => (pvCache ??= await engine.analyse(entry.fen, 10, Math.min(legalAll.length, poisons.length ? 40 : 20)))
    for (const q of Q) {
      if (!pending.has(q.tema)) continue
      if (q.minPly !== undefined && entry.ply < q.minPly) continue
      if (q.maxPly !== undefined && entry.ply > q.maxPly) continue
      if (seen.has(entry.fen + q.chapter)) continue
      let cands: Features[] = []
      if (q.kind === 'isca') {
        if (!poisons.length) continue
        // candidato = qualquer lance que não seja a isca; verificamos com a engine
        cands = [...feats.values()].filter((f) => !f.poisoned)
      } else {
        cands = byTema.get(q.tema) ?? []
        if (q.tema === 'xeque-resposta' && (!inCheck || legalUci(entry.fen).length < 3)) continue
      }
      if (!cands.length) continue
      if (q.kind === 'isca') {
        // roda a engine uma vez e usa o melhor lance como candidato
        const pv = await getPv()
        const best = pv[0]
        if (!best || best.cp < -50 || best.cp > 600) continue
        const bad = poisons.find((p) => {
          const e = pv.find((x) => x.move === p.uci)
          return e && e.cp <= best.cp - 280 && (p.captured === 'p' || VALm(p.captured))
        })
        if (!bad) continue
        const bf = feats.get(best.move)
        if (!bf || bf.captured) continue
        const accepted = pv.filter((p) => p.cp >= best.cp - 60).map((p) => p.move)
        if (accepted.length > 4) continue
        const next = pv[accepted.length]
        if (next && next.cp > best.cp - 150) continue
        const tx = textoPara('isca', bf, 1, { isca: { uci: bad.uci, san: bad.san, piece: bad.piece } })
        if (!push(q, entry.fen, accepted, tx, bf, out, seen)) continue
        if (count(q.tema) >= q.alvo) pending.delete(q.tema)
        continue
      }
      // escolhe o candidato que a engine mais gosta
      let done = false
      for (const cand of cands.slice(0, 3)) {
        const v = verify(q, cand, feats, await getPv())
        if (!v) continue
        const tx = textoPara(q.tema, cand, scanned)
        if (!push(q, entry.fen, v.accepted, tx, cand, out, seen)) continue
        done = true
        break
      }
      if (done && count(q.tema) >= q.alvo) pending.delete(q.tema)
    }
  }
  console.log('varridas', scanned, 'faltaram:', [...pending])
  engine.quit()
  mkdirSync('tools/cache', { recursive: true })
  const porTema: Record<string, Problema[]> = {}
  for (const [t, ps] of out) porTema[t] = ps
  writeFileSync(`tools/cache/tatico-${chArg.join('')}${isBump ? '-bump' : ''}${idBase ? `-${idBase}` : ''}.json`, JSON.stringify(porTema, null, 1))
  for (const q of Q) console.log(q.chapter, q.tema.padEnd(18), count(q.tema), '/', q.alvo)
}
const VALm = (c: string | undefined) => c === 'n' || c === 'b' || c === 'r'

function push(q: Quota, fen: string, accepted: string[], tx: ReturnType<typeof textoPara>, cand: Features, out: Map<string, Problema[]>, seen: Set<string>): boolean {
  const arr = out.get(q.tema) ?? []
  const p: Problema = {
    id: `c${q.chapter}-${q.tema}-${String(arr.length + 1 + idBase).padStart(2, '0')}`,
    fen,
    lances: [accepted[0]!],
    ...(accepted.length > 1 ? { aceitos: accepted.slice(1) } : {}),
    temas: [q.tema],
    rating: rating(fen, q.tema, accepted.length),
    dica: tx.dica,
    explicacao: tx.explicacao,
    ...(tx.erros ? { erros: tx.erros } : {}),
  }
  // garante que o lance principal é o candidato quando ele está aceito
  if (accepted.includes(cand.uci)) {
    p.lances = [cand.uci]
    const rest = accepted.filter((a) => a !== cand.uci)
    if (rest.length) p.aceitos = rest
    else delete p.aceitos
  }
  // só entra se a posição mostra de fato o que o tema promete (e usa o texto escrito a partir dos fatos)
  const rev = revisarProblema({ ...p })
  if (rev.erro) return false
  if (rev.explicacao) p.explicacao = rev.explicacao
  if (rev.dica) p.dica = rev.dica
  arr.push(p)
  out.set(q.tema, arr)
  seen.add(fen + q.chapter)
  return true
}

main()
