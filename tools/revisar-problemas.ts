// Reescreve/valida os textos dos problemas a partir dos fatos da posição.
// Uso: npx tsx tools/revisar-problemas.ts [--escrever]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { revisarProblema } from './gen/revisar.ts'

const escrever = process.argv.includes('--escrever')
let problemas = 0
let reescritos = 0
const erros: string[] = []
for (const f of readdirSync('content/problems').sort()) {
  const arq = `content/problems/${f}`
  const d = JSON.parse(readFileSync(arq, 'utf8'))
  for (const p of d.problemas) {
    problemas++
    const r = revisarProblema(p)
    if (r.erro) erros.push(`${p.id} [${p.temas.join(',')}] ${r.erro}`)
    else {
      if (r.explicacao && r.explicacao !== p.explicacao) {
        if (process.env.VER) console.log(p.id, '\n  ANTES:', p.explicacao, '\n  DEPOIS:', r.explicacao)
        p.explicacao = r.explicacao
        reescritos++
      }
      if (r.dica) p.dica = r.dica
    }
  }
  if (escrever) writeFileSync(arq, JSON.stringify(d, null, 1) + '\n')
}
console.log(`${problemas} problemas; ${reescritos} textos reescritos; ${erros.length} inconsistências`)
for (const e of erros) console.log(' ✗', e)
if (erros.length || (!escrever && reescritos > 0)) {
  if (reescritos > 0 && !escrever) console.log('Há textos desatualizados: rode `npm run revisar:problemas -- --escrever`.')
  process.exit(1)
}
