// Gera o ícone do app (Mestre Torre + Mestre Fischer) e todos os PNGs, inclusive os do Android.
// Uso: node scripts/make-icons.mjs   (usa o Chromium do Playwright)
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const { chromium } = createRequire(import.meta.url)('playwright')
const b64 = (f) => 'data:image/webp;base64,' + readFileSync(f).toString('base64')
const torre = b64('public/personagens/torre-feliz.webp')
const fischer = b64('public/personagens/fischer-feliz.webp')

// Tabuleiro de fundo + dois professores. `fundo=false` gera só os personagens (ícone adaptativo).
function svg({ fundo = true, escala = 1 }) {
  const t = (1 - escala) * 256
  const casas = []
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 0) casas.push(`<rect x="${c * 64}" y="${r * 64}" width="64" height="64"/>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  ${fundo ? `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a8a72"/><stop offset="1" stop-color="#14503f"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/><g fill="#ffffff" opacity=".07">${casas.join('')}</g>` : ''}
  <g transform="translate(${t} ${t}) scale(${escala})"><ellipse cx="256" cy="262" rx="236" ry="214" fill="#fbf6e6"/></g>
  <g transform="translate(${t} ${t}) scale(${escala})">
    <image href="${torre}" x="-10" y="78" width="330" height="330"/>
    <image href="${fischer}" x="190" y="108" width="330" height="330"/>
  </g>
</svg>`
}

writeFileSync('public/icon.svg', svg({}))
const browser = await chromium.launch()
const page = await browser.newPage()
async function png(tamanho, arquivo, opts) {
  await page.setViewportSize({ width: tamanho, height: tamanho })
  const s = svg(opts).replace('<svg ', '<svg width="100%" height="100%" ')
  await page.setContent(`<body style="margin:0;background:${opts.fundo === false ? 'transparent' : '#14503f'};width:${tamanho}px;height:${tamanho}px">${s}</body>`)
  await page.screenshot({ path: arquivo, omitBackground: opts.fundo === false })
  console.log('gerado', arquivo)
}
mkdirSync('public/icons', { recursive: true })
await png(192, 'public/icons/icon-192.png', {})
await png(512, 'public/icons/icon-512.png', {})
await png(512, 'public/icons/icon-maskable-512.png', { escala: 0.8 })
// Fontes para o Android (adaptive icon): primeiro plano transparente (zona segura) e cheio.
mkdirSync('public/icons/android', { recursive: true })
await png(1024, 'public/icons/android/foreground.png', { fundo: false, escala: 0.62 })
await png(1024, 'public/icons/android/icon.png', { escala: 0.9 })
await browser.close()
