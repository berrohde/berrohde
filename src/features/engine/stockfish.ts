/** Stockfish (WASM) rodando em Web Worker. Um pedido por vez (fila). */
export interface PvInfo {
  move: string // UCI
  cp: number | null
  mate: number | null
  depth: number
  pv: string[]
}

export interface ResultadoBusca {
  best: string | null
  linhas: PvInfo[] // ordenadas por multipv
}

export interface OpcoesBusca {
  depth?: number
  movetime?: number
  multipv?: number
  skill?: number // 0..20
}

const URL_MOTOR = `${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`

export class Motor {
  private worker: Worker
  private pronto: Promise<void>
  private fila: Promise<unknown> = Promise.resolve()
  private ouvinte: ((linha: string) => void) | null = null

  constructor() {
    this.worker = new Worker(URL_MOTOR)
    this.worker.onmessage = (e: MessageEvent) => {
      const linha = typeof e.data === 'string' ? e.data : String(e.data)
      this.ouvinte?.(linha)
    }
    this.pronto = new Promise((resolve) => {
      this.ouvinte = (l) => {
        if (l.startsWith('readyok')) {
          this.ouvinte = null
          resolve()
        }
      }
      this.worker.postMessage('uci')
      this.worker.postMessage('isready')
    })
  }

  private enviar(c: string) {
    this.worker.postMessage(c)
  }

  busca(fen: string, op: OpcoesBusca = {}): Promise<ResultadoBusca> {
    const tarefa = this.fila.then(() => this.executar(fen, op))
    this.fila = tarefa.catch(() => undefined)
    return tarefa
  }

  private async executar(fen: string, op: OpcoesBusca): Promise<ResultadoBusca> {
    await this.pronto
    const multipv = op.multipv ?? 1
    this.enviar('ucinewgame')
    this.enviar(`setoption name MultiPV value ${multipv}`)
    this.enviar(`setoption name Skill Level value ${op.skill ?? 20}`)
    this.enviar(`position fen ${fen}`)
    const vez = fen.split(' ')[1] === 'b' ? -1 : 1
    const linhas = new Map<number, PvInfo>()
    return new Promise<ResultadoBusca>((resolve) => {
      this.ouvinte = (l) => {
        if (l.startsWith('info') && l.includes(' pv ')) {
          const mpv = Number(/ multipv (\d+)/.exec(l)?.[1] ?? 1)
          const depth = Number(/ depth (\d+)/.exec(l)?.[1] ?? 0)
          const cp = /score cp (-?\d+)/.exec(l)?.[1]
          const mate = /score mate (-?\d+)/.exec(l)?.[1]
          const pv = (/ pv (.+)$/.exec(l)?.[1] ?? '').trim().split(/\s+/)
          // Stockfish dá a nota do ponto de vista de quem joga; convertemos para o das brancas.
          linhas.set(mpv, {
            move: pv[0] ?? '',
            cp: cp !== undefined ? Number(cp) * vez : null,
            mate: mate !== undefined ? Number(mate) * vez : null,
            depth,
            pv,
          })
        } else if (l.startsWith('bestmove')) {
          this.ouvinte = null
          const best = l.split(/\s+/)[1]
          resolve({
            best: best && best !== '(none)' ? best : null,
            linhas: [...linhas.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]),
          })
        }
      }
      const go = op.movetime ? `go movetime ${op.movetime}` : `go depth ${op.depth ?? 12}`
      this.enviar(go)
    })
  }

  parar() {
    this.enviar('stop')
  }

  encerrar() {
    this.worker.terminate()
  }
}

let unico: Motor | null = null
export function motor(): Motor {
  unico ??= new Motor()
  return unico
}

/** Nota em centipeões do ponto de vista das brancas, com mate limitado. */
export function notaCp(l: PvInfo | undefined): number {
  if (!l) return 0
  if (l.mate !== null) return l.mate > 0 ? 10000 - l.mate : -10000 - l.mate
  return l.cp ?? 0
}
