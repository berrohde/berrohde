import { Capacitor } from '@capacitor/core'
import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { PERSONAGENS, aplicarNomes, type ProfessorId } from '../characters/characters'

/** Voz com a Web Speech API (pt-BR). Tom e velocidade vêm de characters.ts. */
let ativa = true
export const definirVozAtiva = (v: boolean) => {
  ativa = v
  if (!v) parar()
}

/** No app Android (Capacitor) o WebView não tem speechSynthesis: usamos o motor de voz nativo. */
const nativo = () => Capacitor.isNativePlatform()
export const vozDisponivel = () => nativo() || (typeof window !== 'undefined' && 'speechSynthesis' in window)
const webDisponivel = () => typeof window !== 'undefined' && 'speechSynthesis' in window

let vozes: SpeechSynthesisVoice[] = []
function carregarVozes() {
  if (!webDisponivel()) return
  vozes = window.speechSynthesis.getVoices()
}
if (webDisponivel()) {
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

/** Hash estável (FNV-1a) do que é falado; o gerador de áudio usa a mesma conta. */
export function chaveFala(professor: string, texto: string): string {
  let h = 0x811c9dc5
  const t = professor + '|' + texto
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** Áudios neurais pré-gerados (public/audio). Se não houver o áudio, usa a voz do aparelho. */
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
  if (nativo()) void TextToSpeech.stop().catch(() => undefined)
  else if (webDisponivel()) window.speechSynthesis.cancel()
}

export function falar(texto: string, professor: ProfessorId) {
  const t = limpar(aplicarNomes(texto, professor))
  if (!t) return
  const w = window as unknown as { __falas?: { p: string; t: string }[] }
  w.__falas?.push({ p: professor, t }) // usado só pelo gerador de áudio (tools/audio)
  if (!ativa || !vozDisponivel()) return
  parar()
  const meu = pedido
  const chave = chaveFala(professor, t)
  void carregarIndice().then(() => {
    if (meu !== pedido || !ativa) return
    if (indice?.has(chave)) {
      const a = new Audio(`${import.meta.env.BASE_URL}audio/${professor}/${chave}.ogg`)
      tocando = a
      a.onerror = () => {
        if (meu === pedido) falarDoAparelho(t, professor)
      }
      void a.play().catch(() => {
        if (meu === pedido) falarDoAparelho(t, professor)
      })
    } else falarDoAparelho(t, professor)
  })
}

function falarDoAparelho(t: string, professor: ProfessorId) {
  if (nativo()) {
    const c = PERSONAGENS[professor]
    void TextToSpeech.speak({ text: t, lang: 'pt-BR', rate: c.voz.rate, pitch: c.voz.pitch, volume: 1, category: 'ambient', queueStrategy: 0 }).catch(() => undefined)
    return
  }
  const u = new SpeechSynthesisUtterance(t)
  const p = PERSONAGENS[professor]
  u.lang = 'pt-BR'
  u.pitch = p.voz.pitch
  u.rate = p.voz.rate
  const v = escolherVoz()
  if (v) u.voice = v
  window.speechSynthesis.speak(u)
}
