import { PERSONAGENS, aplicarNomes, type ProfessorId } from '../characters/characters'

/** Voz com a Web Speech API (pt-BR). Tom e velocidade vêm de characters.ts. */
let ativa = true
export const definirVozAtiva = (v: boolean) => {
  ativa = v
  if (!v) parar()
}

export const vozDisponivel = () => typeof window !== 'undefined' && 'speechSynthesis' in window

let vozes: SpeechSynthesisVoice[] = []
function carregarVozes() {
  if (!vozDisponivel()) return
  vozes = window.speechSynthesis.getVoices()
}
if (vozDisponivel()) {
  carregarVozes()
  window.speechSynthesis.addEventListener?.('voiceschanged', carregarVozes)
}

function escolherVoz(): SpeechSynthesisVoice | undefined {
  if (!vozes.length) carregarVozes()
  return vozes.find((v) => v.lang.toLowerCase() === 'pt-br') ?? vozes.find((v) => v.lang.toLowerCase().startsWith('pt'))
}

function limpar(texto: string): string {
  return texto
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parar() {
  if (vozDisponivel()) window.speechSynthesis.cancel()
}

export function falar(texto: string, professor: ProfessorId) {
  if (!ativa || !vozDisponivel()) return
  const t = limpar(aplicarNomes(texto, professor))
  if (!t) return
  parar()
  const u = new SpeechSynthesisUtterance(t)
  const p = PERSONAGENS[professor]
  u.lang = 'pt-BR'
  u.pitch = p.voz.pitch
  u.rate = p.voz.rate
  const v = escolherVoz()
  if (v) u.voice = v
  window.speechSynthesis.speak(u)
}
