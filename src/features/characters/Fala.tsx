import { useEffect, useRef, useState } from 'react'
import { TeacherAvatar } from './TeacherAvatar'
import { aplicarNomes, type ProfessorId } from './characters'
import type { Expressao } from '../content/schema'
import { falar, parar } from '../audio/voz'
import { notacaoPt } from '../../shared/notacao'

interface Props {
  professor: ProfessorId
  expressao?: Expressao
  texto: string
  tom?: 'normal' | 'certo' | 'errado'
  /** Muda a cada nova fala (para a voz repetir mesmo com texto igual). */
  chave?: string | number
}

const reduzido = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Professor + balão de fala com efeito de digitação e voz. */
export function Fala({ professor, expressao = 'neutro', texto, tom = 'normal', chave }: Props) {
  const completo = notacaoPt(aplicarNomes(texto, professor))
  const [n, setN] = useState(0)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    falar(completo, professor)
    if (reduzido()) {
      setN(completo.length)
      return () => parar()
    }
    setN(0)
    let i = 0
    timer.current = setInterval(() => {
      i += 2
      setN(i)
      if (i >= completo.length && timer.current) clearInterval(timer.current)
    }, 22)
    return () => {
      if (timer.current) clearInterval(timer.current)
      parar()
    }
  }, [completo, professor, chave])

  return (
    <div className="teacher">
      <TeacherAvatar professor={professor} expressao={expressao} />
      <div className={`bubble ${tom === 'certo' ? 'right' : tom === 'errado' ? 'wrong' : ''}`} onClick={() => setN(completo.length)} aria-live="polite">
        <span className="sr-only">{completo}</span>
        <span aria-hidden="true">{completo.slice(0, n)}</span>
      </div>
    </div>
  )
}
