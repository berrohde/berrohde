import type { ProfessorId } from './characters'
import type { Expressao } from '../content/schema'

interface Props {
  professor: ProfessorId
  expressao?: Expressao
  className?: string
}

const ALT: Record<ProfessorId, string> = {
  fischer: 'Professor peixe laranja de óculos, gravata-borboleta e capelo',
  torre: 'Professor torre azul com barba branca, coroa dourada e bengala',
}

/** Ilustrações em public/personagens/<professor>-<expressao>.webp (4 expressões cada). */
export function TeacherAvatar({ professor, expressao = 'neutro', className }: Props) {
  return (
    <div className={`avatar ${className ?? ''}`}>
      <img
        className="sway"
        src={`${import.meta.env.BASE_URL}personagens/${professor}-${expressao}.webp`}
        alt={ALT[professor]}
        width={420}
        height={420}
        draggable={false}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      />
    </div>
  )
}
