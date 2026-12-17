import { useEffect, useState } from 'react'

/** Hora atual que se atualiza sozinha (para contagem de corações etc.). */
export function useAgora(ms = 15000): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return agora
}
