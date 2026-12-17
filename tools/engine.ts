// Wrapper UCI em Node para o Stockfish (usado só nos scripts de geração/validação).
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

export interface PvInfo {
  move: string
  cp: number // do ponto de vista de quem joga; mates viram ±(100000 - n*100)
  mate: number | null
  depth: number
  pv: string[]
}

export class NodeEngine {
  private proc: ChildProcessWithoutNullStreams
  private buf = ''
  private waiters: Array<(line: string) => boolean> = []

  constructor(flavor: 'lite-single' | 'single' = 'lite-single') {
    const path = require('stockfish').findEngine(flavor) as string
    this.proc = spawn(process.execPath, [path], { stdio: 'pipe' })
    this.proc.stdout.on('data', (d) => {
      this.buf += d.toString()
      let i
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).trim()
        this.buf = this.buf.slice(i + 1)
        this.waiters = this.waiters.filter((w) => !w(line))
      }
    })
  }

  send(cmd: string) {
    this.proc.stdin.write(cmd + '\n')
  }

  private waitFor(pred: (l: string) => boolean): Promise<void> {
    return new Promise((res) => {
      this.waiters.push((l) => {
        if (pred(l)) {
          res()
          return true
        }
        return false
      })
    })
  }

  async init(opts: Record<string, string | number> = {}) {
    this.send('uci')
    await this.waitFor((l) => l === 'uciok')
    for (const [k, v] of Object.entries(opts)) this.send(`setoption name ${k} value ${v}`)
    this.send('isready')
    await this.waitFor((l) => l === 'readyok')
  }

  /** Analisa uma posição e devolve as N melhores linhas (multipv). */
  async analyse(fen: string, depth: number, multipv = 1): Promise<PvInfo[]> {
    this.send(`setoption name MultiPV value ${multipv}`)
    this.send(`position fen ${fen}`)
    const last = new Map<number, PvInfo>()
    const done = new Promise<void>((res) => {
      this.waiters.push((l) => {
        if (l.startsWith('info') && l.includes(' pv ') && l.includes('score')) {
          const mpv = Number(/multipv (\d+)/.exec(l)?.[1] ?? 1)
          const d = Number(/depth (\d+)/.exec(l)?.[1] ?? 0)
          const cpM = /score cp (-?\d+)/.exec(l)
          const mateM = /score mate (-?\d+)/.exec(l)
          const pvAll = (/ pv (.+)$/.exec(l)?.[1] ?? '').split(' ')
          const mv = pvAll[0]
          if (mv && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(mv)) {
            const mate = mateM ? Number(mateM[1]) : null
            const cp = mate !== null ? (mate > 0 ? 100000 - mate * 100 : -100000 - mate * 100) : Number(cpM?.[1] ?? 0)
            last.set(mpv, { move: mv, cp, mate, depth: d, pv: pvAll })
          }
        }
        if (l.startsWith('bestmove')) {
          res()
          return true
        }
        return false
      })
    })
    this.send(`go depth ${depth}`)
    await done
    return [...last.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1])
  }

  quit() {
    this.send('quit')
    this.proc.kill()
  }
}
