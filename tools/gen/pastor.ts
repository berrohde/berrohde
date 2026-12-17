// Problemas do mate do pastor (ataque e defesa) montados por sequências de lances e verificados.
import { Chess } from 'chess.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { NodeEngine } from '../engine.ts'
import type { Problema } from './types.ts'

const play = (moves: string[]) => {
  const c = new Chess()
  for (const m of moves) c.move(m)
  return c
}
const mates = (c: Chess) => c.moves({ verbose: true }).filter((m) => { const t = new Chess(c.fen()); t.move(m.san); return t.isCheckmate() })

async function main() {
  const eng = new NodeEngine('lite-single')
  await eng.init()
  const whiteOrders = [['e4', 'e5', 'Bc4', null, 'Qh5', null], ['e4', 'e5', 'Qh5', null, 'Bc4', null], ['e4', 'e5', 'Bc4', null, 'Qf3', null]]
  const blackSecond = ['Nc6', 'Bc5', 'Nf6', 'd6', 'Nge7', 'Bc5', 'd5', 'f5']
  const blackThird = ['Nf6', 'Nc6', 'd6', 'Nge7', 'Bc5', 'Be7', 'a6', 'h6', 'Qe7', 'g6', 'Nh6', 'Qf6']
  const seenA = new Set<string>()
  const seenD = new Set<string>()
  const attack: Problema[] = []
  const defense: Problema[] = []
  for (const ord of whiteOrders)
    for (const b1 of blackSecond)
      for (const b2 of blackThird) {
        const seq = [ord[0]!, ord[1]!, ord[2]!, b1, ord[4]!]
        try {
          const c = play(seq)
          // posição de DEFESA: pretas jogam; ameaça Qxf7#?
          if (c.turn() === 'b' && !seenD.has(c.fen()) && defense.length < 8) {
            const threat = mates(new Chess(c.fen().replace(' b ', ' w ')))
            if (threat.length) {
              seenD.add(c.fen())
              const legal = c.moves({ verbose: true })
              const allowing = legal.filter((m) => { const t = new Chess(c.fen()); t.move(m.san); return mates(t).length > 0 })
              const pv = await eng.analyse(c.fen(), 12, Math.min(legal.length, 12))
              const best = pv[0]!
              const ok = pv.filter((p) => p.cp >= best.cp - 70 && !allowing.some((a) => a.from + a.to + (a.promotion ?? '') === p.move))
              if (ok.length >= 1 && ok.length <= 4 && best.cp > -150 && allowing.length >= 3 && !allowing.some((a) => ok.some((o) => o.move === a.from + a.to))) {
                const popular = allowing.filter((a) => ['Nf6', 'Nc6', 'd6', 'Bc5', 'Nge7', 'a6', 'h6', 'd5', 'Be7'].includes(a.san)).slice(0, 4)
                const mateSan = threat[0]!.san
                defense.push({
                  id: '',
                  fen: c.fen(),
                  lances: [ok[0]!.move],
                  ...(ok.length > 1 ? { aceitos: ok.slice(1).map((o) => o.move) } : {}),
                  temas: ['mate-pastor', 'defesa-pastor'],
                  rating: 560,
                  dica: 'As brancas ameaçam mate em f7 (' + mateSan + '). Defende f7 ou ataca a dama.',
                  explicacao: 'A dama e o bispo miram em f7, e só o rei defende. Para escapar tu precisa defender f7 (com a dama ou um cavalo) ou ganhar tempo atacando a dama.',
                  erros: popular.map((a) => ({ lance: a.from + a.to + (a.promotion ?? ''), texto: `Depois de ${a.san}, as brancas jogam ${mateSan} e é mate. Tu esqueceu de defender f7!` })),
                })
              }
            }
          }
          // posição de ATAQUE: após b2 (preto), as brancas dão mate em f7?
          const seq2 = [...seq, b2]
          const d = play(seq2)
          if (d.turn() === 'w' && !seenA.has(d.fen()) && attack.length < 8) {
            const mm = mates(d)
            if (mm.length && mm.length <= 2 && mm.every((m) => m.to === 'f7')) {
              seenA.add(d.fen())
              attack.push({
                id: '',
                fen: d.fen(),
                lances: [mm[0]!.from + mm[0]!.to],
                ...(mm.length > 1 ? { aceitos: mm.slice(1).map((m) => m.from + m.to) } : {}),
                temas: ['mate-pastor', 'ataque-pastor'],
                rating: 450,
                dica: 'A dama e o bispo atacam a mesma casa. Qual é a casa mais fraca do rei preto?',
                explicacao: 'A dama captura em f7, protegida pelo bispo em c4. O rei não pode capturar, nem fugir, nem bloquear: é o mate do pastor!',
              })
            }
          }
        } catch {
          /* sequência ilegal: ignora */
        }
      }
  eng.quit()
  const res = [...attack.slice(0, 6), ...defense.slice(0, 6)]
  res.forEach((p, i) => (p.id = `c2-mate-pastor-${String(i + 1).padStart(2, '0')}`))
  mkdirSync('tools/cache', { recursive: true })
  writeFileSync('tools/cache/pastor.json', JSON.stringify(res, null, 1))
  console.log('ataque', attack.length, 'defesa', defense.length, '→', res.length)
}
main()
