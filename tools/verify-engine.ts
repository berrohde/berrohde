/**
 * Confere com o Stockfish as respostas das perguntas das aulas e dos problemas.
 * É mais lento que o validate:content (usa o motor), então é um script separado: npm run validate:engine
 * Erros = resposta marcada como certa é claramente pior que o melhor lance, ou o melhor lance do motor
 * (bem melhor) não está entre as respostas aceitas.
 */
import { Chess } from 'chess.js'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NodeEngine, type PvInfo } from './engine.ts'
import { capituloSchema, conjuntoProblemasSchema } from '../src/features/content/schema.ts'

const root = join(import.meta.dirname, '..')
const erros: string[] = []
const avisos: string[] = []

function paraUci(fen: string, lance: string): string | null {
  const c = new Chess(fen)
  try {
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(lance)) return lance
    const m = c.move(lance)
    return m.from + m.to + (m.promotion ?? '')
  } catch {
    return null
  }
}

const pont = (x: PvInfo | undefined): number => (x ? (x.mate !== null ? (x.mate > 0 ? 10000 - x.mate : -10000 - x.mate) : x.cp) : -99999)

/** Nota (para quem joga em `fen`) de um lance qualquer: a da linha do motor, ou a da posição depois do lance. */
async function notaDoLance(eng: NodeEngine, fen: string, uci: string, pv: PvInfo[], prof: number): Promise<number> {
  const achado = pv.find((x) => x.move === uci)
  if (achado) return pont(achado)
  const c = new Chess(fen)
  try {
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return -99999
  }
  if (c.isCheckmate()) return 10000
  if (c.isDraw() || c.isStalemate()) return 0
  const depois = await eng.analyse(c.fen(), prof, 1)
  return -pont(depois[0])
}

/** Erro se o lance aceito for bem pior que o melhor E não for uma vitória esmagadora do mesmo jeito. */
const ruim = (melhor: number, aceito: number) => melhor - aceito > 150 && aceito < 700

async function main() {
  const eng = new NodeEngine('lite-single')
  await eng.init()
  const prof = Number(process.env.DEPTH ?? 12)
  let perguntas = 0
  let problemas = 0

  for (const f of readdirSync(join(root, 'content/chapters')).sort()) {
    const cap = capituloSchema.parse(JSON.parse(readFileSync(join(root, 'content/chapters', f), 'utf8')))
    for (const aula of cap.aulas) {
      for (const [i, p] of aula.passos.entries()) {
        if (p.tipo !== 'pergunta' || p.conceito) continue
        perguntas++
        const where = `${aula.id} passo ${i + 1}`
        const n = new Chess(p.fen).moves().length
        const pv = await eng.analyse(p.fen, prof, Math.min(n, 8))
        const corretos = p.corretos.map((c) => paraUci(p.fen, c)).filter((x): x is string => Boolean(x))
        const melhor = pont(pv[0])
        let melhorCerto = -99999
        for (const c of corretos) melhorCerto = Math.max(melhorCerto, await notaDoLance(eng, p.fen, c, pv, prof))
        if (ruim(melhor, melhorCerto)) erros.push(`${where}: o motor prefere ${pv[0]?.move} (${melhor}), mas as respostas certas valem só ${melhorCerto}`)
        for (const x of pv) {
          const v = pont(x)
          const igual = melhor >= 9000 ? v === melhor : v >= melhor - 40
          if (!corretos.includes(x.move) && igual && v > 150) avisos.push(`${where}: ${x.move} também é ótimo (${v}) e não está em "corretos"`)
        }
      }
    }
  }

  for (const f of readdirSync(join(root, 'content/problems')).sort()) {
    const set = conjuntoProblemasSchema.parse(JSON.parse(readFileSync(join(root, 'content/problems', f), 'utf8')))
    for (const p of set.problemas) {
      problemas++
      const n = new Chess(p.fen).moves().length
      const pv = await eng.analyse(p.fen, Math.min(prof, 10), Math.min(n, 5))
      const aceitos = [p.lances[0]!, ...(p.aceitos ?? [])]
      let melhorAceito = -99999
      for (const c of aceitos) melhorAceito = Math.max(melhorAceito, await notaDoLance(eng, p.fen, c, pv, Math.min(prof, 10)))
      if (ruim(pont(pv[0]), melhorAceito)) erros.push(`${p.id}: o motor prefere ${pv[0]?.move} (${pont(pv[0])}) ao lance do problema (${melhorAceito})`)
    }
  }
  eng.quit()
  console.log(`Perguntas conferidas: ${perguntas}; problemas conferidos: ${problemas}`)
  for (const a of avisos) console.log('AVISO', a)
  for (const e of erros) console.log('ERRO ', e)
  if (erros.length) process.exit(1)
  console.log('OK: respostas coerentes com o Stockfish.')
}
main()
