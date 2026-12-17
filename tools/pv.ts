// Autoria: mostra a melhor linha (em SAN) do Stockfish.  npx tsx tools/pv.ts "<fen>" [prof] [multipv]
import { Chess } from 'chess.js'
import { NodeEngine } from './engine.ts'
const fen = process.argv[2]!
const depth = Number(process.argv[3] ?? 18)
const mpv = Number(process.argv[4] ?? 3)
const e = new NodeEngine('lite-single')
await e.init()
const pv = await e.analyse(fen, depth, mpv)
for (const p of pv) {
  const c = new Chess(fen)
  const san: string[] = []
  for (const m of p.pv) {
    try { san.push(c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san) } catch { break }
  }
  console.log((p.mate !== null ? `mate ${p.mate}` : String(p.cp)).padEnd(8), san.join(' '))
}
e.quit()
