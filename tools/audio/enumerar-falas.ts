// Lista TODAS as falas que o app pode dizer (aulas, problemas, erros, telas) e confere se há áudio.
// Uso:
//   npx tsx tools/audio/enumerar-falas.ts            -> confere contra public/audio/index.json (sai com erro se faltar)
//   npx tsx tools/audio/enumerar-falas.ts --listar F  -> grava a lista (uma linha JSON) em F, para gerar-audio.py
import { Chess } from 'chess.js'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { FALA, chaveFala, falaPerguntaErro, falaProblemaAcerto, falaProblemaErro, falaProblemaInicial, falaTeste, textoParaVoz } from '../../src/features/audio/falas.ts'

type Prof = 'fischer' | 'torre'
const lerJson = (d: string) => readdirSync(d).sort().map((f) => JSON.parse(readFileSync(`${d}/${f}`, 'utf8')))
const caps = lerJson('content/chapters')
const conjuntos: Record<string, any> = {}
for (const c of lerJson('content/problems')) conjuntos[c.id] = c
const profDoProblema = new Map<string, Prof>()
for (const cap of caps) for (const p of conjuntos[cap.conjuntoProblemas]?.problemas ?? []) profDoProblema.set(p.id, cap.professor)

const falas = new Map<string, { p: Prof; t: string }>()
const add = (p: Prof, bruto: string | undefined) => {
  if (!bruto) return
  const t = textoParaVoz(p, bruto)
  if (t) falas.set(chaveFala(p, t), { p, t })
}

function mates(fen: string): { algumMate: boolean } {
  const c = new Chess(fen)
  const algum = c.moves({ verbose: true }).some((m) => {
    const t = new Chess(fen)
    t.move(m)
    return t.isCheckmate()
  })
  return { algumMate: algum }
}

function contarMates(fen: string): number {
  const c = new Chess(fen)
  return c.moves({ verbose: true }).filter((m) => {
    const t = new Chess(fen)
    t.move(m)
    return t.isCheckmate()
  }).length
}

function falasDoProblema(prof: Prof, pr: any) {
  const vez = pr.fen.split(' ')[1] === 'b' ? 'pretas' : 'brancas'
  add(prof, falaProblemaInicial(pr.enunciado, vez))
  add(prof, pr.dica)
  const ehMate = pr.mateFinal || pr.temas.some((t: string) => t.startsWith('mate')) || mates(pr.fen).algumMate
  add(prof, falaProblemaAcerto(pr.explicacao, false))
  if (ehMate) add(prof, falaProblemaAcerto(pr.explicacao, true))
  // acerto com outro lance aceito (ou outro mate): cita o lance principal
  let sanPrincipal: string | undefined
  try {
    sanPrincipal = new Chess(pr.fen).move({ from: pr.lances[0].slice(0, 2), to: pr.lances[0].slice(2, 4), promotion: pr.lances[0][4] }).san
  } catch {
    sanPrincipal = undefined
  }
  if (sanPrincipal && (pr.aceitos?.length || (ehMate && contarMates(pr.fen) > 1))) {
    add(prof, falaProblemaAcerto(pr.explicacao, false, sanPrincipal))
    if (ehMate) add(prof, falaProblemaAcerto(pr.explicacao, true, sanPrincipal))
  }
  for (const e of pr.erros ?? []) for (const seta of [false, true]) add(prof, falaProblemaErro(e.texto, seta))
  for (const seta of [false, true]) add(prof, falaProblemaErro(undefined, seta))
  if (pr.lances.length > 1) {
    add(prof, FALA.problemaAdversario)
    add(prof, FALA.problemaDeNovo)
  }
}

for (const cap of caps) {
  const prof: Prof = cap.professor
  // problemas avulsos (treino livre, revisão, teste de nível): o professor do capítulo do problema
  for (const pr of conjuntos[cap.conjuntoProblemas].problemas) falasDoProblema(prof, pr)
  cap.aulas.forEach((aula: any, indice: number) => {
    const anterior = caps[caps.indexOf(cap) - 1]
    if (indice === 0 && anterior && anterior.professor !== cap.professor && cap.passaBastao) add(anterior.professor, cap.passaBastao)
    for (const p of aula.passos) {
      if (p.tipo === 'fala') add(prof, p.texto)
      else if (p.tipo === 'posicao') add(prof, p.texto ?? FALA.posicaoPadrao)
      else if (p.tipo === 'animar') add(prof, p.texto ?? FALA.animarPadrao)
      else if (p.tipo === 'pergunta') {
        add(prof, p.texto)
        add(prof, p.dica)
        add(prof, p.feedback.acerto)
        for (const seta of [false, true]) {
          add(prof, falaPerguntaErro(undefined, p.feedback.erro, p.erroComum, seta))
          for (const e of p.errosEspecificos ?? []) add(prof, falaPerguntaErro(e.texto, p.feedback.erro, p.erroComum, seta))
        }
      } else if (p.tipo === 'problemas') {
        add(prof, FALA.praticar)
        const lista = (conjuntos[p.conjunto]?.problemas ?? []).filter((x: any) => x.temas.includes(p.tema)).slice(p.inicio ?? 0, (p.inicio ?? 0) + p.quantidade)
        for (const pr of lista) falasDoProblema(prof, pr) // com o professor da aula (pode diferir do capítulo do problema)
      }
    }
  })
}
add('torre', falaTeste(10))
add('fischer', FALA.vsEngine)

const lista = [...falas.values()]
const i = process.argv.indexOf('--listar')
if (i >= 0) {
  writeFileSync(process.argv[i + 1]!, JSON.stringify(lista) + '\n')
  console.log(lista.length, 'falas listadas')
} else {
  const idx = new Set<string>(existsSync('public/audio/index.json') ? JSON.parse(readFileSync('public/audio/index.json', 'utf8')) : [])
  const faltam = [...falas.entries()].filter(([k, v]) => !idx.has(k) || !existsSync(`public/audio/${v.p}/${k}.ogg`))
  console.log(`${lista.length} falas; ${faltam.length} sem áudio`)
  for (const [, v] of faltam.slice(0, 15)) console.log(' ✗', v.p, '-', v.t.slice(0, 110))
  if (faltam.length) process.exit(1)
}
