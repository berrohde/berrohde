// Gera os problemas do capítulo 7 (finais): rei+peão x rei, mate com torre e com dama.
// Tudo verificado pelo Stockfish completo (single-thread) em profundidade alta + chess.js.
import { Chess } from 'chess.js'
import { writeFileSync, mkdirSync } from 'node:fs'
import { NodeEngine } from '../engine.ts'
import { mulberry32 } from './rng.ts'
import type { Problema } from './types.ts'

const rnd = mulberry32(777)
const ri = (n: number) => Math.floor(rnd() * n)

function fenFrom(pieces: Array<[string, number, number]>, turn: 'w' | 'b'): string | null {
  const board: string[][] = Array.from({ length: 8 }, () => Array(8).fill(''))
  for (const [p, f, r] of pieces) {
    if (board[r]![f]) return null
    board[r]![f] = p
  }
  const rows = []
  for (let r = 7; r >= 0; r--) {
    let s = ''
    let e = 0
    for (let f = 0; f < 8; f++) {
      const c = board[r]![f]!
      if (!c) e++
      else {
        if (e) s += e
        e = 0
        s += c
      }
    }
    if (e) s += e
    rows.push(s)
  }
  const fen = `${rows.join('/')} ${turn} - - 0 1`
  try {
    const c = new Chess(fen)
    // lado que não joga não pode estar em xeque
    const other = new Chess(fen.replace(` ${turn} `, ` ${turn === 'w' ? 'b' : 'w'} `))
    if (other.inCheck()) return null
    if (c.isGameOver()) return null
    return fen
  } catch {
    return null
  }
}

const rating = (base: number) => Math.round(base / 10) * 10

async function main() {
  const eng = new NodeEngine('lite-single')
  await eng.init({ Hash: 128 })
  const out: Record<string, Problema[]> = { oposicao: [], quadrado: [], 'rei-peao': [], 'mate-torre-final': [], 'mate-dama-final': [] }
  const add = (tema: string, p: Omit<Problema, 'id' | 'temas'>, extraTemas: string[] = []) => {
    const arr = out[tema]!
    arr.push({ id: `c7-${tema}-${String(arr.length + 1).padStart(2, '0')}`, temas: [tema, ...extraTemas], ...p })
  }

  // ---------- Rei + peão x rei ----------
  let tries = 0
  while ((out.oposicao!.length < 10 || out['rei-peao']!.length < 10 || out.quadrado!.length < 10) && tries < 4000) {
    tries++
    const wk: [number, number] = [ri(8), ri(8)]
    const bk: [number, number] = [ri(8), ri(8)]
    const pf = ri(8)
    const pr = 1 + ri(5) // peão nas fileiras 2..6
    const kind = ri(3) // 0: brancas jogam (oposição / rei-peão); 1,2: pretas jogam (quadrado: defensor)
    const turn = kind === 0 ? 'w' : 'b'
    const fen = fenFrom([['K', ...wk], ['P', pf, pr], ['k', ...bk]], turn)
    if (!fen) continue
    const c = new Chess(fen)
    const legal = c.moves({ verbose: true })
    if (legal.length < 3) continue
    const pv = await eng.analyse(fen, 20, Math.min(legal.length, 8))
    if (pv.length < 3) continue
    // pontuação sempre do ponto de vista de quem joga: para as pretas (defensor) o draw é ~0 e perder é muito negativo
    const best = pv[0]!
    if (kind === 0) {
      if (best.cp < 500) continue // precisa ser vitória
      const win = pv.filter((p) => p.cp >= 500)
      const draw = pv.filter((p) => Math.abs(p.cp) <= 60)
      if (win.length > 2 || draw.length < 2 || win.length + draw.length < pv.length - 2) continue
      const bestSan = legal.find((m) => m.from + m.to === win[0]!.move)!
      const kingMove = bestSan.piece === 'k'
      const tema = kingMove ? 'oposicao' : 'rei-peao'
      if (out[tema]!.length >= 11) continue
      const drawSan = legal.find((m) => m.from + m.to === draw[0]!.move)!
      add(tema, {
        fen,
        lances: [win[0]!.move],
        ...(win.length > 1 ? { aceitos: win.slice(1).map((w) => w.move) } : {}),
        rating: rating(700 + (kingMove ? 100 : 0)),
        dica: kingMove ? 'Só o rei pode ajudar o peão aqui. Procura a casa que te dá a oposição ou que domina a casa na frente do peão.' : 'O teu rei já está bem colocado. Pensa se agora é hora de avançar o peão.',
        explicacao: kingMove
          ? `${bestSan.san} é o único lance que mantém a vitória (a oposição ou a casa-chave). Outros lances, como ${drawSan.san}, deixam o rei preto segurar o empate.`
          : `${bestSan.san} vence: o rei está na frente do peão e agora é a hora de empurrar. Outros lances, como ${drawSan.san}, deixam escapar a vitória.`,
      })
    } else {
      // defensor (pretas) joga: quadrado
      if (pf < 0) continue
      const draw = pv.filter((p) => p.cp >= -60)
      const lose = pv.filter((p) => p.cp <= -500)
      if (!draw.length || draw.length > 2 || !lose.length || draw.length + lose.length < pv.length - 1) continue
      if (out.quadrado!.length >= 11) continue
      const best1 = legal.find((m) => m.from + m.to === draw[0]!.move)!
      if (best1.piece !== 'k') continue
      const distProm = 7 - pr // casas até a promoção
      add('quadrado', {
        fen,
        lances: [draw[0]!.move],
        ...(draw.length > 1 ? { aceitos: draw.slice(1).map((w) => w.move) } : {}),
        rating: rating(760),
        dica: `O peão branco precisa de ${distProm} lance(s) para promover. Imagina o quadrado que ele forma até a oitava fileira: o teu rei consegue entrar nele?`,
        explicacao: `${best1.san} leva o rei preto para dentro do "quadrado" do peão, e daí ele consegue alcançá-lo. Os outros lances deixam o rei fora do quadrado: o peão promove sem ninguém segurar.`,
      })
    }
  }
  console.log('KPK tentativas', tries, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])))

  // ---------- Mate com torre / dama ----------
  for (const [tema, piece, alvo] of [['mate-torre-final', 'R', 12], ['mate-dama-final', 'Q', 12]] as const) {
    let t = 0
    while (out[tema]!.length < alvo && t < 6000) {
      t++
      const wk: [number, number] = [ri(8), ri(8)]
      const bk: [number, number] = [ri(8), ri(8)]
      const wp: [number, number] = [ri(8), ri(8)]
      // para ficar didático, o rei preto fica perto da borda
      if (bk[0] !== 0 && bk[0] !== 7 && bk[1] !== 0 && bk[1] !== 7) continue
      const fen = fenFrom([['K', ...wk], [piece, ...wp], ['k', ...bk]], 'w')
      if (!fen) continue
      const c = new Chess(fen)
      if (c.inCheck()) continue
      const legal = c.moves({ verbose: true })
      const pv = await eng.analyse(fen, 12, Math.min(legal.length, 30))
      const mates = pv.filter((p) => p.mate !== null && p.mate > 0)
      if (!mates.length) continue
      const m1 = mates.filter((p) => p.mate === 1)
      const n1 = out[tema]!.filter((p) => p.lances.length === 1).length
      if (m1.length && m1.length <= 3) {
        if (n1 >= 6) continue
        const f = legal.find((m) => m.from + m.to === m1[0]!.move)!
        add(tema, {
          fen,
          lances: [m1[0]!.move],
          ...(m1.length > 1 ? { aceitos: m1.slice(1).map((x) => x.move) } : {}),
          rating: rating(piece === 'R' ? 620 : 560),
          dica: `Procura um xeque com ${piece === 'R' ? 'a torre' : 'a dama'} em que o rei preto não tenha para onde ir. O teu rei ajuda a cobrir as casas.`,
          explicacao: `${f.san} é mate: o rei preto está encostado na borda, ${piece === 'R' ? 'a torre' : 'a dama'} dá xeque e as casas de fuga estão cobertas pelo teu rei e por ${piece === 'R' ? 'ela mesma' : 'ela'}.`,
        })
        continue
      }
      // mate em 2: exatamente um primeiro lance vence em 2 e as respostas do adversário são todas mate no seguinte
      const m2 = mates.filter((p) => p.mate === 2)
      if (m1.length === 0 && m2.length === 1) {
        if (out[tema]!.length - n1 >= 6) continue
        const first = m2[0]!.move
        const c2 = new Chess(fen)
        const mv = legal.find((m) => m.from + m.to + (m.promotion ?? '') === first)!
        c2.move(mv.san)
        if (c2.isGameOver()) continue
        const replies = c2.moves({ verbose: true })
        let ok = true
        let reply = ''
        let worst = -1
        for (const r of replies) {
          const c3 = new Chess(c2.fen())
          c3.move(r.san)
          const pr = await eng.analyse(c3.fen(), 8, 1)
          if (!(pr[0] && pr[0].mate === 1)) { ok = false; break }
          // a resposta "mais teimosa": a que o motor escolheria
          if (worst < 0) { reply = r.from + r.to + (r.promotion ?? ''); worst = 0 }
        }
        if (!ok || !reply) continue
        const best = await eng.analyse(c2.fen(), 10, 1)
        reply = best[0]!.move
        add(tema, {
          fen,
          lances: [first, reply, 'xxxx'],
          rating: rating(piece === 'R' ? 760 : 700),
          dica: `Aqui não dá mate em 1. Faz um lance de espera ou de aproximação que tire todas as casas do rei preto, sem dar afogamento.`,
          explicacao: `${mv.san} é o lance preciso: seja qual for a resposta do rei preto, tu dá mate no lance seguinte. Primeiro limita o rei, depois dá o xeque final.`,
        })
        out[tema]![out[tema]!.length - 1]!.lances.pop() // o lance final varia: vale qualquer mate (mateFinal)
        out[tema]![out[tema]!.length - 1]!.mateFinal = true
      }
    }
    console.log(tema, 'tentativas', t, out[tema]!.length)
  }
  eng.quit()
  mkdirSync('tools/cache', { recursive: true })
  writeFileSync('tools/cache/finais.json', JSON.stringify(out, null, 1))
}
main()
