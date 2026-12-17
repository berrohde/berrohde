/**
 * Valida TODO o conteúdo (aulas e problemas): schema (zod), FENs, lances legais, mates, referências,
 * nomes hardcoded e quantidades mínimas. Uso: npm run validate:content
 */
import { Chess } from 'chess.js'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { capituloSchema, conjuntoProblemasSchema, type Capitulo, type ConjuntoProblemas, type Passo } from '../src/features/content/schema.ts'
import { PERSONAGENS } from '../src/features/characters/characters.ts'

const root = join(import.meta.dirname, '..')
const errors: string[] = []
const warns: string[] = []
const err = (m: string) => errors.push(m)

function fenOk(fen: string, where: string): Chess | null {
  try {
    const c = new Chess(fen)
    // quem NÃO joga não pode estar em xeque
    const parts = fen.split(' ')
    parts[1] = parts[1] === 'w' ? 'b' : 'w'
    parts[3] = '-'
    const other = new Chess(parts.join(' '), { skipValidation: true })
    if (other.inCheck()) {
      err(`${where}: FEN ilegal (o lado que não joga está em xeque): ${fen}`)
      return null
    }
    return c
  } catch (e) {
    err(`${where}: FEN inválido "${fen}" (${(e as Error).message})`)
    return null
  }
}

/** Joga um lance (SAN ou UCI), checando também os sufixos + e #. Devolve a posição depois, ou null. */
function jogar(fen: string, lance: string, where: string): Chess | null {
  const c = new Chess(fen)
  try {
    let mv
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(lance)) mv = c.move({ from: lance.slice(0, 2), to: lance.slice(2, 4), promotion: lance[4] })
    else mv = c.move(lance)
    if (lance.endsWith('#') && !c.isCheckmate()) err(`${where}: "${lance}" está marcado como mate, mas não é mate (${mv.san}) em ${fen}`)
    else if (lance.endsWith('+') && !c.isCheck()) err(`${where}: "${lance}" está marcado como xeque, mas não dá xeque em ${fen}`)
    else if (c.isCheckmate() && !lance.endsWith('#') && !/^[a-h][1-8]/.test(lance)) warns.push(`${where}: "${lance}" dá mate; considere escrever ${mv.san}`)
    return c
  } catch {
    err(`${where}: lance ilegal "${lance}" na posição ${fen}`)
    return null
  }
}

// "Torre" sozinho é a peça do xadrez; só proibimos o nome completo (e o apelido que não é palavra comum).
const NOMES_PROIBIDOS = [...Object.values(PERSONAGENS).map((p) => p.nome), ...Object.values(PERSONAGENS).map((p) => p.apelido).filter((n) => n !== 'Torre')]
const NOMES_FIXOS = ['Mestre Fischer', 'Mestre Torre', 'Fischer', 'Mestre Peixe']
const VARS_OK = new Set(['nome', 'fischer', 'torre'])

function checarTexto(t: string | undefined, where: string) {
  if (!t) return
  if (/\bTODO\b|\bFIXME\b|\bXXX\b/.test(t) || /lorem ipsum|placeholder/i.test(t)) err(`${where}: texto com marcador de pendência`)
  for (const n of [...NOMES_PROIBIDOS, ...NOMES_FIXOS]) if (t.includes(n)) err(`${where}: nome fixo "${n}" no texto; use {{fischer}}, {{torre}} ou {{nome}}`)
  for (const m of t.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) if (!VARS_OK.has(m[1]!)) err(`${where}: variável desconhecida {{${m[1]}}}`)
  if (/\{\{|\}\}/.test(t.replace(/\{\{\s*\w+\s*\}\}/g, ''))) err(`${where}: chaves {{ }} mal formadas`)
}

// ---------- carregar ----------
function lerJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    err(`${path}: JSON inválido (${(e as Error).message})`)
    return null
  }
}

const capDir = join(root, 'content', 'chapters')
const probDir = join(root, 'content', 'problems')
const capitulos: Capitulo[] = []
for (const f of readdirSync(capDir).filter((x) => x.endsWith('.json')).sort()) {
  const raw = lerJson(join(capDir, f))
  if (!raw) continue
  const r = capituloSchema.safeParse(raw)
  if (!r.success) {
    for (const i of r.error.issues) err(`${f}: ${i.path.join('.')}: ${i.message}`)
    continue
  }
  capitulos.push(r.data)
}
const conjuntos = new Map<string, ConjuntoProblemas>()
for (const f of readdirSync(probDir).filter((x) => x.endsWith('.json')).sort()) {
  const raw = lerJson(join(probDir, f))
  if (!raw) continue
  const r = conjuntoProblemasSchema.safeParse(raw)
  if (!r.success) {
    for (const i of r.error.issues.slice(0, 8)) err(`${f}: ${i.path.join('.')}: ${i.message}`)
    continue
  }
  conjuntos.set(r.data.id, r.data)
}

// ---------- capítulos ----------
capitulos.sort((a, b) => a.ordem - b.ordem)
capitulos.forEach((c, i) => {
  if (c.ordem !== i + 1) err(`${c.id}: ordem ${c.ordem} fora da sequência (esperado ${i + 1})`)
  const prev = capitulos[i - 1]
  if (prev && prev.professor !== c.professor && !c.passaBastao) err(`${c.id}: professor mudou (${prev.professor} → ${c.professor}) mas falta "passaBastao"`)
  checarTexto(c.passaBastao, `${c.id}.passaBastao`)
  checarTexto(c.titulo, `${c.id}.titulo`)
  if (!conjuntos.has(c.conjuntoProblemas)) err(`${c.id}: conjuntoProblemas "${c.conjuntoProblemas}" não existe`)
})
const idsAula = new Set<string>()
let totalPassos = 0
let totalPerguntas = 0
for (const cap of capitulos) {
  for (const aula of cap.aulas) {
    const w = `${cap.id}/${aula.id}`
    if (idsAula.has(aula.id)) err(`${w}: id de aula repetido`)
    idsAula.add(aula.id)
    checarTexto(aula.titulo, `${w}.titulo`)
    checarTexto(aula.resumo, `${w}.resumo`)
    const ultimo = aula.passos[aula.passos.length - 1]
    if (ultimo?.tipo !== 'problemas') err(`${w}: a aula deve terminar com um passo "problemas"`)
    if (aula.passos.filter((p) => p.tipo === 'problemas').length !== 1) err(`${w}: deve ter exatamente 1 passo "problemas"`)
    if (!aula.passos.some((p) => p.tipo === 'pergunta')) err(`${w}: precisa de ao menos 1 pergunta`)
    let fenAtual: string | null = null
    aula.passos.forEach((p: Passo, i) => {
      const ww = `${w}#${i + 1}(${p.tipo})`
      totalPassos++
      if ('texto' in p) checarTexto(p.texto, ww)
      if (p.tipo === 'fala') return
      if (p.tipo === 'problemas') {
        const set = conjuntos.get(p.conjunto)
        if (!set) return err(`${ww}: conjunto "${p.conjunto}" não existe`)
        if (set.capitulo !== cap.ordem) err(`${ww}: conjunto ${p.conjunto} é de outro capítulo`)
        const n = set.problemas.filter((x) => x.temas.includes(p.tema)).length
        if (n < p.inicio + p.quantidade) err(`${ww}: tema "${p.tema}" tem ${n} problemas, mas a aula pede ${p.quantidade} a partir de ${p.inicio}`)
        return
      }
      for (const s of [...(p.setas ?? [])]) if (s.de === s.para) err(`${ww}: seta de uma casa para ela mesma`)
      if (p.tipo === 'posicao') {
        if (fenOk(p.fen, ww)) fenAtual = p.fen
        return
      }
      if (p.tipo === 'animar') {
        const inicio = p.fen ?? fenAtual
        if (!inicio) return err(`${ww}: animar sem FEN e sem posição anterior`)
        if (p.fen && !fenOk(p.fen, ww)) return
        if (p.fen) fenAtual = p.fen
        let c: Chess | null = new Chess(inicio)
        for (const l of p.lances) {
          c = c && jogar(c.fen(), l, ww)
          if (!c) break
        }
        return
      }
      if (p.tipo === 'pergunta') {
        totalPerguntas++
        if (!fenOk(p.fen, ww)) return
        fenAtual = p.fen
        checarTexto(p.dica, `${ww}.dica`)
        checarTexto(p.erroComum, `${ww}.erroComum`)
        checarTexto(p.feedback.acerto, `${ww}.feedback`)
        checarTexto(p.feedback.erro, `${ww}.feedback`)
        for (const e of p.errosEspecificos ?? []) {
          checarTexto(e.texto, ww)
          jogar(p.fen, e.lance, `${ww}.errosEspecificos`)
        }
        const cs = new Chess(p.fen)
        const legais = new Set(cs.moves())
        for (const l of p.corretos) {
          jogar(p.fen, l, `${ww}.corretos`)
          if (!/^[a-h][1-8][a-h][1-8]/.test(l) && !legais.has(l) && ![...legais].some((x) => x.replace(/[+#]/g, '') === l.replace(/[+#]/g, ''))) err(`${ww}: "${l}" não é lance legal`)
        }
      }
    })
  }
}

// ---------- problemas ----------
const MATE_TEMAS = new Set(['mate1', 'mate-corredor', 'mate-dama', 'mate-torre', 'ataque-pastor'])
let totalProblemas = 0
const fensVistas = new Map<string, string>()
const idsProb = new Set<string>()
for (const set of conjuntos.values()) {
  const cap = capitulos.find((c) => c.ordem === set.capitulo)
  if (!cap) err(`${set.id}: capítulo ${set.capitulo} não existe`)
  const porTema = new Map<string, number>()
  for (const p of set.problemas) {
    totalProblemas++
    const w = `${set.id}/${p.id}`
    if (idsProb.has(p.id)) err(`${w}: id de problema repetido`)
    idsProb.add(p.id)
    for (const t of p.temas) porTema.set(t, (porTema.get(t) ?? 0) + 1)
    checarTexto(p.dica, `${w}.dica`)
    checarTexto(p.explicacao, `${w}.explicacao`)
    checarTexto(p.enunciado, `${w}.enunciado`)
    const c0 = fenOk(p.fen, w)
    if (!c0) continue
    const key = p.fen.split(' ').slice(0, 4).join(' ')
    if (fensVistas.has(key) && fensVistas.get(key) !== set.id) warns.push(`${w}: posição repetida em ${fensVistas.get(key)}`)
    else if (fensVistas.get(key) === set.id) err(`${w}: posição repetida dentro do mesmo conjunto`)
    fensVistas.set(key, set.id)
    if (c0.isGameOver()) err(`${w}: a posição já está terminada`)
    const primeiros = [p.lances[0]!, ...(p.aceitos ?? [])]
    if (new Set(primeiros).size !== primeiros.length) err(`${w}: lances aceitos repetidos`)
    for (const m of primeiros) {
      const d = jogar(p.fen, m, `${w}.aceito`)
      if (!d) continue
      if (p.temas.some((t) => MATE_TEMAS.has(t)) && !d.isCheckmate()) err(`${w}: tema de mate, mas ${m} não dá mate`)
    }
    // linha completa
    let c: Chess | null = new Chess(p.fen)
    for (const m of p.lances) {
      c = c && jogar(c.fen(), m, `${w}.linha`)
      if (!c) break
    }
    if (c && p.mateFinal) {
      const mates = c.moves({ verbose: true }).filter((m) => { const t = new Chess(c!.fen()); t.move(m.san); return t.isCheckmate() })
      if (!mates.length) err(`${w}: mateFinal, mas não há mate depois da linha`)
      if (p.lances.length % 2 !== 0) err(`${w}: mateFinal exige linha com lance do adversário no fim`)
    } else if (p.lances.length % 2 === 0) err(`${w}: a linha deve terminar em lance do usuário (ímpar)`)
    if (c && p.temas.includes('mate-torre-final') && p.mateFinal) {
      /* ok */
    }
    for (const e of p.erros ?? []) {
      checarTexto(e.texto, `${w}.erros`)
      jogar(p.fen, e.lance, `${w}.erros`)
      if (primeiros.includes(e.lance)) err(`${w}: erro específico coincide com uma resposta correta`)
    }
  }
  if (set.problemas.length < 40) err(`${set.id}: só ${set.problemas.length} problemas (mínimo 40)`)
  console.log(`  ${set.id}: ${set.problemas.length} problemas — ` + [...porTema.entries()].map(([t, n]) => `${t}:${n}`).join(' '))
}
if (!existsSync(join(root, 'content', 'chapters'))) err('pasta content/chapters não existe')

console.log(`\nCapítulos: ${capitulos.length} | Aulas: ${idsAula.size} | Passos: ${totalPassos} | Perguntas: ${totalPerguntas} | Problemas: ${totalProblemas}`)
if (capitulos.length !== 7) err(`esperado 7 capítulos, achei ${capitulos.length}`)
if (idsAula.size !== 35) err(`esperado 35 aulas, achei ${idsAula.size}`)
for (const w of warns.slice(0, 20)) console.log('  aviso:', w)
if (errors.length) {
  console.error(`\n✗ ${errors.length} erro(s):`)
  for (const e of errors.slice(0, 80)) console.error('  -', e)
  process.exit(1)
}
console.log('\n✓ Conteúdo válido.')
