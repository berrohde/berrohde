// Copia o Stockfish (lite, single-thread, ~1,7 MB) de node_modules para public/stockfish.
import { mkdirSync, copyFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'node_modules', 'stockfish', 'bin')
const dst = join(root, 'public', 'stockfish')
mkdirSync(dst, { recursive: true })
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  if (!existsSync(join(src, f))) throw new Error(`Falta ${f} em node_modules/stockfish/bin — rode npm install.`)
  copyFileSync(join(src, f), join(dst, f))
}
console.log('Stockfish copiado para public/stockfish')
