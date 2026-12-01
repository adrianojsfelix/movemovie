import type {Roteiro, Transicao} from './schema/roteiro';
import type {CenaTemporizada} from './tempo';

/** Efeitos da biblioteca em projetos/_sons/ (gerados por scripts/gerar-sons.py). */
export type Som = 'whoosh' | 'whoosh-saida' | 'pop' | 'pop-saida' | 'clique' | 'impacto' | 'sino' | 'marcador' | 'papel';
export type SomAgendado = {som: Som; frame: number; volume: number};

/** Quanto tempo antes do corte os elementos começam a sair (frames). */
export const FRAMES_SAIDA = 8;

/**
 * Decide os sons de cada cena a partir do que acontece na tela:
 * - transição (troca de modo, capítulo, card): whoosh
 * - elementos entrando: pop (lettering, objeto, ilustração, barras), clique (texto, palavra em destaque),
 *   papel + marca-texto (card), impacto (capítulo), sino (número grande)
 * - elementos saindo: pop-saida (texto de impacto) e whoosh-saida (lettering saindo de cena)
 * Frames são relativos ao início da cena.
 */
export function sonsDaCena(
  cena: CenaTemporizada,
  anterior: CenaTemporizada | undefined,
  proxima: CenaTemporizada | undefined,
  transicao: Transicao = 'corte',
): SomAgendado[] {
  if (cena.sons === 'nenhum') return [];
  const s: SomAgendado[] = [];
  const add = (som: Som, frame: number, volume = 1) => {
    if (frame >= -12 && frame < cena.duracaoFrames) s.push({som, frame, volume});
  };
  const v = cena.visual;
  const fim = cena.duracaoFrames;

  // Transição de entrada
  const trocouModo = anterior && anterior.modo !== cena.modo;
  if (v.tipo === 'titulo_capitulo') {
    add('whoosh', 0, 0.9);
    add('impacto', 8, 0.8);
  } else if (v.tipo === 'card_manchete') {
    add('papel', 0, 0.9);
    if (v.destaque) add('marcador', 18, 0.9);
  } else if (anterior && transicao !== 'corte') {
    // A transição começa ~10 frames antes do corte: o sopro acompanha o movimento
    add('whoosh', -8, transicao === 'fade' ? 0.45 : 0.7);
  } else if (trocouModo) {
    add('whoosh', 0, 0.7);
  }

  // Elementos entrando
  switch (v.tipo) {
    case 'lettering': {
      add('pop', 3, 0.6);
      if (v.objeto) add('pop', 11, 0.7);
      // Clique quando o sublinhado da palavra em destaque é desenhado
      if (v.destaque) add('clique', v.texto.trim().split(/\s+/).length * 3 + 10, 0.8);
      break;
    }
    case 'imagem':
      if (cena.modo === 'ilustrado') add('pop', 1, 0.7);
      break;
    case 'numero_grande':
      add('pop', 0, 0.6);
      add('sino', 32, 0.5);
      break;
    case 'comparacao':
      v.itens.forEach((_, i) => add('pop', 6 + i * 7, 0.55 + i * 0.05));
      break;
  }
  if (cena.texto_tela && v.tipo !== 'lettering') add('clique', 6, 0.7);

  // Elementos saindo (antes do corte)
  if (cena.texto_tela && v.tipo !== 'lettering') add('pop-saida', fim - FRAMES_SAIDA, 0.6);
  if (v.tipo === 'lettering') add('whoosh-saida', fim - FRAMES_SAIDA, proxima?.visual.tipo === 'lettering' ? 0.35 : 0.6);

  return s;
}

/** Volume final de um som (volume geral do roteiro × peso do som). */
export const volumeSom = (roteiro: Roteiro, peso: number) => Math.min(1, (roteiro.sons?.volume ?? 0.4) * peso);
export const sonsAtivos = (roteiro: Roteiro) => roteiro.sons?.ativo !== false;
