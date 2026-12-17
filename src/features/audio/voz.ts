import type { ProfessorId } from '../characters/characters'
import { aplicarNomes } from '../characters/characters'
import { chaveFala, limparParaVoz } from './falas'

/**
 * Voz dos professores: SEMPRE os áudios neurais pré-gerados (public/audio, voz Piper pt-BR).
 * Não há voz do aparelho como reserva — se um áudio faltar, o professor fica calado (e o aviso
 * aparece no console em desenvolvimento). `npm run audio:checar` garante que nenhum falta.
 */
let ativa = true
export const definirVozAtiva = (v: boolean) => {
  ativa = v
  if (!v) parar()
}

export const vozDisponivel = () => typeof Audio !== 'undefined'

let indice: Set<string> | null = null
let indicePromessa: Promise<void> | null = null
function carregarIndice(): Promise<void> {
  indicePromessa ??= fetch(import.meta.env.BASE_URL + 'audio/index.json')
    .then((r) => (r.ok ? r.json() : []))
    .then((l: string[]) => {
      indice = new Set(l)
    })
    .catch(() => {
      indice = new Set()
    })
  return indicePromessa
}
void carregarIndice()

let tocando: HTMLAudioElement | null = null
let pedido = 0

export function parar() {
  pedido++
  if (tocando) {
    tocando.pause()
    tocando = null
  }
}

export function falar(texto: string, professor: ProfessorId) {
  const t = limparParaVoz(aplicarNomes(texto, professor))
  if (!t) return
  const w = window as unknown as { __falas?: { p: string; t: string }[] }
  w.__falas?.push({ p: professor, t }) // usado só pelo conferidor de áudios (tools/audio)
  if (!ativa || !vozDisponivel()) return
  parar()
  const meu = pedido
  const chave = chaveFala(professor, t)
  void carregarIndice().then(() => {
    if (meu !== pedido || !ativa) return
    if (!indice?.has(chave)) {
      if (import.meta.env.DEV) console.warn(`[voz] sem áudio para (${professor}): ${t}`)
      return
    }
    const a = new Audio(`${import.meta.env.BASE_URL}audio/${professor}/${chave}.ogg`)
    tocando = a
    void a.play().catch(() => undefined)
  })
}
