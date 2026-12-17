// Gera um "pool" de posições realistas jogando partidas rápidas Stockfish-contra-Stockfish
// com ruído (escolhe entre os melhores lances de forma ponderada). Saída: tools/cache/pool.json
import { Chess } from 'chess.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { NodeEngine } from '../engine.ts'
import { mulberry32 } from './rng.ts'

const GAMES = Number(process.argv[2] ?? 240)
const WORKERS = 4
const MAX_PLY = 90

async function playGame(engine: NodeEngine, seed: number, out: Map<string, number>) {
  const rnd = mulberry32(seed)
  const chess = new Chess()
  for (let ply = 0; ply < MAX_PLY && !chess.isGameOver(); ply++) {
    const fen = chess.fen()
    const key = fen.split(' ').slice(0, 4).join(' ')
    if (ply >= 2 && !out.has(key)) out.set(key, ply)
    const depth = ply < 8 ? 6 : 3
    const info = await engine.analyse(fen, depth, 4)
    if (!info.length) break
    // ponderação: o melhor é o mais provável, mas erros acontecem (é isso que gera táticas)
    const weights = ply < 8 ? [0.3, 0.3, 0.25, 0.15] : [0.45, 0.28, 0.17, 0.1]
    let r = rnd()
    let pick = info[0]!
    for (let i = 0; i < info.length; i++) {
      r -= weights[i] ?? 0.05
      if (r <= 0) {
        pick = info[i]!
        break
      }
    }
    const m = chess.move({ from: pick.move.slice(0, 2), to: pick.move.slice(2, 4), promotion: pick.move[4] })
    if (!m) break
  }
}

async function main() {
  const pool = new Map<string, number>()
  const engines = await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      const e = new NodeEngine('lite-single')
      await e.init()
      return e
    }),
  )
  let next = 0
  await Promise.all(
    engines.map(async (e) => {
      while (next < GAMES) {
        const g = next++
        await playGame(e, 1000 + g, pool)
        if (g % 20 === 0) console.log(`partida ${g}/${GAMES} — posições: ${pool.size}`)
      }
    }),
  )
  engines.forEach((e) => e.quit())
  mkdirSync('tools/cache', { recursive: true })
  writeFileSync('tools/cache/pool.json', JSON.stringify([...pool.entries()].map(([k, ply]) => ({ fen: k + ' 0 1', ply }))))
  console.log('pool pronto:', pool.size)
}
main()
