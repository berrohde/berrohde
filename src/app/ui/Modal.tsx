import { useEffect, useRef, type ReactNode } from 'react'

export function Modal({ children, aoFechar, titulo }: { children: ReactNode; aoFechar?: () => void; titulo: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar?.()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [aoFechar])
  return (
    <div className="overlay" onClick={aoFechar}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <h2>{titulo}</h2>
        {children}
      </div>
    </div>
  )
}
