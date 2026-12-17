import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app/App'
import './styles/global.css'

// No app do celular os arquivos já vêm dentro do APK. Um service worker antigo guardava
// uma cópia velha das telas e escondia as atualizações: aqui ele é removido e o cache limpo.
if (Capacitor.isNativePlatform()) {
  void (async () => {
    let limpou = false
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? []
    for (const r of regs) limpou = (await r.unregister()) || limpou
    if ('caches' in window) {
      for (const k of await caches.keys()) limpou = (await caches.delete(k)) || limpou
    }
    if (limpou) location.reload()
  })()
} else {
  registerSW({ immediate: true })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
