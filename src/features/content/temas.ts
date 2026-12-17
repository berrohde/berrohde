/** Nomes amigáveis dos temas (usados no treino livre e no perfil). O capítulo diz qual aula ensina o tema. */
export interface TemaInfo { id: string; titulo: string; capitulo: number }

export const TEMAS: TemaInfo[] = [
  { id: 'proteger', titulo: 'Proteger peças atacadas', capitulo: 1 },
  { id: 'pendurada', titulo: 'Peça pendurada', capitulo: 1 },
  { id: 'troca-boa', titulo: 'Trocas e valor das peças', capitulo: 1 },
  { id: 'isca', titulo: 'Fugir de iscas', capitulo: 1 },
  { id: 'xeque-resposta', titulo: 'Responder a um xeque', capitulo: 2 },
  { id: 'mate-corredor', titulo: 'Mate de corredor', capitulo: 2 },
  { id: 'mate-pastor', titulo: 'Mate do pastor', capitulo: 2 },
  { id: 'mate-dama', titulo: 'Mate com dama', capitulo: 2 },
  { id: 'mate-torre', titulo: 'Mate com torre', capitulo: 2 },
  { id: 'mate1', titulo: 'Mate em 1 lance', capitulo: 2 },
  { id: 'garfo-cavalo', titulo: 'Garfo de cavalo', capitulo: 3 },
  { id: 'garfo-peao', titulo: 'Garfo de peão', capitulo: 3 },
  { id: 'garfo-dama', titulo: 'Garfo de dama', capitulo: 3 },
  { id: 'garfo-xeque', titulo: 'Garfo com xeque', capitulo: 3 },
  { id: 'cravada-absoluta', titulo: 'Cravada absoluta', capitulo: 4 },
  { id: 'cravada-relativa', titulo: 'Cravada relativa', capitulo: 4 },
  { id: 'cravada-explorar', titulo: 'Explorar cravadas', capitulo: 4 },
  { id: 'cravada-escapar', titulo: 'Escapar de cravadas', capitulo: 4 },
  { id: 'descoberto', titulo: 'Ataque descoberto', capitulo: 5 },
  { id: 'xeque-descoberto', titulo: 'Xeque descoberto', capitulo: 5 },
  { id: 'xeque-duplo', titulo: 'Xeque duplo', capitulo: 5 },
  { id: 'centro', titulo: 'Controlar o centro', capitulo: 6 },
  { id: 'desenvolver', titulo: 'Desenvolver as peças', capitulo: 6 },
  { id: 'roque', titulo: 'Roque', capitulo: 6 },
  { id: 'armadilha', titulo: 'Armadilhas de abertura', capitulo: 6 },
  { id: 'dama-cedo', titulo: 'Dama cedo demais', capitulo: 6 },
  { id: 'oposicao', titulo: 'Oposição', capitulo: 7 },
  { id: 'rei-peao', titulo: 'Rei e peão', capitulo: 7 },
  { id: 'quadrado', titulo: 'Regra do quadrado', capitulo: 7 },
  { id: 'mate-torre-final', titulo: 'Mate com torre (final)', capitulo: 7 },
  { id: 'mate-dama-final', titulo: 'Mate com dama (final)', capitulo: 7 },
]
const mapa = new Map(TEMAS.map((t) => [t.id, t]))
export const temaInfo = (id: string): TemaInfo | undefined => mapa.get(id)
/** Temas "de verdade" (os que aparecem no treino); os agregados (checklist, garfo, descoberto-mix, ataque/defesa-pastor) ficam de fora. */
export const temaTitulo = (id: string) => mapa.get(id)?.titulo ?? id
