// Gera os PNGs do app a partir de public/icon.svg usando o Chromium do Playwright.
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'

// O Playwright vem instalado globalmente neste ambiente; localmente basta `npm i -D playwright`.
const { chromium } = createRequire(import.meta.url)('playwright')
const svg = readFileSync('public/icon.svg', 'utf8')
mkdirSync('public/icons', { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage()

async function gerar(tamanho, arquivo, margem = 0) {
  await page.setViewportSize({ width: tamanho, height: tamanho })
  const inner = tamanho * (1 - margem * 2)
  const html = `<body style="margin:0;background:#1f6f5c;display:grid;place-items:center;width:${tamanho}px;height:${tamanho}px"><div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body>`
  await page.setContent(html)
  await page.screenshot({ path: arquivo, omitBackground: false })
  console.log('gerado', arquivo)
}
await gerar(192, 'public/icons/icon-192.png')
await gerar(512, 'public/icons/icon-512.png')
await gerar(512, 'public/icons/icon-maskable-512.png', 0.1) // área segura para ícone adaptativo
await browser.close()
