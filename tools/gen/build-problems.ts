// Junta os arquivos de tools/cache em content/problems/capN.json (um conjunto por capítulo).
// Os problemas já foram verificados na geração; `npm run validate:content` verifica tudo de novo.
import { Chess } from 'chess.js'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Problema } from './types.ts'
import { revisarProblema } from './revisar.ts'

type P = Problema & { enunciado?: string }

const dir = 'tools/cache'
const arquivos = readdirSync(dir)
  .filter((f) => /^(tatico-.*|finais|pastor)\.json$/.test(f))
  // arquivos "-bump" depois dos normais: os ids iguais sobrescrevem
  .sort((a, b) => Number(a.includes('bump')) - Number(b.includes('bump')) || a.localeCompare(b))

const porId = new Map<string, P>()
for (const f of arquivos) {
  const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Record<string, P[]> | P[]
  const lista = Array.isArray(d) ? d : Object.values(d).flat()
  for (const p of lista) porId.set(p.id, p)
}

// Garfo de peão por promoção é, na verdade, garfo de dama: fora.
for (const [id, p] of porId) if (p.temas.includes('garfo-peao') && p.lances[0]!.length === 5) porId.delete(id)

// Reprovados na reconferência mais funda com o Stockfish (npm run validate:engine): ficam de fora.
for (const id of ['c4-cravada-relativa-05']) porId.delete(id)

// Texto escrito a partir dos fatos da posição; quem não mostra o que o tema promete fica de fora.
for (const [id, p] of porId) {
  const r = revisarProblema(p)
  if (r.erro) {
    console.log(`  fora: ${id} (${r.erro})`)
    porId.delete(id)
    continue
  }
  if (r.explicacao) p.explicacao = r.explicacao
  if (r.dica) p.dica = r.dica
}

const capDe = (p: P) => Number(/^c(\d)-/.exec(p.id)?.[1])

/** Correções de gênero, contrações e concordância no texto gerado. */
function polir(t: string): string {
  return t
    .replace(/\bTua (bispo|cavalo|peão|rei)\b/g, 'Teu $1')
    .replace(/\btua (bispo|cavalo|peão|rei)\b/g, 'teu $1')
    .replace(/\bTeu (dama|torre)\b/g, 'Tua $1')
    .replace(/\bteu (dama|torre)\b/g, 'tua $1')
    .replace(/\bpor a\b/g, 'pela')
    .replace(/\bpor o\b/g, 'pelo')
    .replace(/\bde a\b/g, 'da')
    .replace(/\bde o\b/g, 'do')
    .replace(/\b(O|o|Teu|teu) (cavalo|bispo|peão|rei)\b([^.:!?]{0,40}?)\b(estava|está) (pendurada|cravada)\b/g, (_m, a: string, n: string, mid: string, v: string, part: string) => `${a} ${n}${mid} ${v} ${part.replace(/a$/, 'o')}`)
    .replace(/\b(A|a|Tua|tua) (dama|torre)\b([^.:!?]{0,40}?)\b(estava|está) (pendurado|cravado)\b/g, (_m, a: string, n: string, mid: string, v: string, part: string) => `${a} ${n}${mid} ${v} ${part.replace(/o$/, 'a')}`)
    .replace(/(crava o (?:peão|bispo|cavalo|rei)(?: em [a-h][1-8])?): ela\b/g, '$1: ele')
    .replace(/(desenvolve o (?:cavalo|bispo) para [a-h][1-8], onde) ela\b/g, '$1 ele')
    .replace(/(\d+) lance\(s\)/g, (_m, n: string) => `${n} ${Number(n) === 1 ? 'lance' : 'lances'}`)
    .replace(/ {2,}/g, ' ')
}

function ajustarUnico(p: P, t: string): string {
  return p.aceitos?.length ? t.replace('é o único lance que mantém a vitória', 'é um dos lances que mantêm a vitória') : t
}

function enunciado(p: P): string | undefined {
  if (p.enunciado) return p.enunciado
  const t = p.temas
  if (t.includes('centro')) return 'Ocupa o centro com um peão (e4, d4, e5 ou d5).'
  if (t.includes('desenvolver')) return 'Desenvolve uma peça: tira um cavalo ou um bispo da fileira de trás.'
  if (t.includes('roque')) return 'Põe o rei em segurança.'
  if (t.includes('dama-cedo')) return 'Ataca a dama adversária e desenvolve ao mesmo tempo.'
  if (t.includes('xeque-resposta')) return 'Teu rei está em xeque! Escolhe o melhor jeito de sair.'
  if (t.includes('defesa-pastor')) return `Cuidado com o mate do pastor! Defende ${p.fen.split(' ')[1] === 'b' ? 'f7' : 'f2'}.`
  if (t.some((x) => x.startsWith('mate'))) {
    const c = new Chess(p.fen)
    try {
      for (const u of p.lances) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    } catch {
      return undefined
    }
    const n = Math.ceil(p.lances.length / 2) + (p.mateFinal ? 1 : 0)
    if (c.isCheckmate() || p.mateFinal) return n === 1 ? 'Dá mate em 1 lance.' : `Dá mate em ${n} lances.`
  }
  return undefined
}

// Temas "mistos" para as aulas de revisão de cada capítulo: pontas finais das listas por tema.
const MIX: Record<string, Array<[string, number]>> = {
  checklist: [['pendurada', 2], ['troca-boa', 1], ['proteger', 2], ['isca', 1]],
  garfo: [['garfo-cavalo', 2], ['garfo-peao', 1], ['garfo-dama', 1], ['garfo-xeque', 2]],
  'descoberto-mix': [['descoberto', 2], ['xeque-descoberto', 2], ['xeque-duplo', 2]],
}

mkdirSync('content/problems', { recursive: true })
const resumo: string[] = []
for (let cap = 1; cap <= 7; cap++) {
  const vistos = new Set<string>()
  let lista = [...porId.values()]
    .filter((p) => capDe(p) === cap)
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter((p) => (vistos.has(p.fen) ? false : (vistos.add(p.fen), true))) // mesma posição duas vezes no capítulo: fica a primeira
    .map((p) => ({ ...p }))
  // ordem: por tema principal (ordem do primeiro tema), depois por dificuldade
  const ordemTemas = [...new Set(lista.map((p) => p.temas[0]!))]
  lista.sort((a, b) => ordemTemas.indexOf(a.temas[0]!) - ordemTemas.indexOf(b.temas[0]!) || a.rating - b.rating || a.id.localeCompare(b.id))
  for (const p of lista) {
    p.dica = polir(p.dica)
    p.explicacao = ajustarUnico(p, polir(p.explicacao))
    if (p.erros) p.erros = p.erros.map((e) => ({ ...e, texto: polir(e.texto) }))
    const en = enunciado(p)
    if (en) p.enunciado = en
  }
  // mistos
  for (const [mix, fontes] of Object.entries(MIX)) {
    for (const [tema, n] of fontes) {
      const deste = lista.filter((p) => p.temas.includes(tema))
      if (!deste.length || !lista.some((p) => p.temas.includes(tema))) continue
      if (!(mix in MIX) || !fontes.some(([t]) => t === tema)) continue
      for (const p of deste.slice(-n)) if (!p.temas.includes(mix)) p.temas = [...p.temas, mix]
    }
  }
  lista = lista.map((p) => ({ ...p }))
  const out = { id: `cap${cap}`, capitulo: cap, problemas: lista }
  writeFileSync(`content/problems/cap${cap}.json`, JSON.stringify(out, null, 1) + '\n')
  const contagem = new Map<string, number>()
  for (const p of lista) for (const t of p.temas) contagem.set(t, (contagem.get(t) ?? 0) + 1)
  resumo.push(`cap${cap}: ${lista.length} problemas — ${[...contagem].map(([t, n]) => `${t}:${n}`).join(' ')}`)
}
console.log(resumo.join('\n'))
if (!existsSync('content/problems/cap1.json')) process.exit(1)
