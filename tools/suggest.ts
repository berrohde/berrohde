// Ajuda de autoria: mostra os melhores lances do Stockfish para um FEN.  npx tsx tools/suggest.ts "<fen>" [profundidade]
import { Chess } from 'chess.js'
import { NodeEngine } from './engine.ts'

const fen = process.argv[2]!
const depth = Number(process.argv[3] ?? 14)
const e = new NodeEngine('lite-single')
await e.init()
const c = new Chess(fen)
const pv = await e.analyse(fen, depth, Math.min(10, c.moves().length))
for (const p of pv) {
  const m = c.moves({ verbose: true }).find((x) => x.from + x.to + (x.promotion ?? '') === p.move)
  console.log((m?.san ?? p.move).padEnd(8), p.mate !== null ? `mate ${p.mate}` : p.cp)
}
e.quit()
