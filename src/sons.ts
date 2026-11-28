import type {Roteiro} from './schema/roteiro';
import type {CenaTemporizada} from './tempo';

/** Efeitos da biblioteca em projetos/_sons/ (gerados por scripts/gerar-sons.py). */
export type Som = 'whoosh' | 'whoosh-saida' | 'pop' | 'pop-saida' | 'clique' | 'impacto' | 'sino' | 'marcador' | 'papel';
export type SomAgendado = {som: Som; frame: number; volume: number};

/** Quanto tempo antes do corte os elementos começam a sair (frames). */
export const FRAMES_SAIDA = 8;

/**
 * Decide os sons de cada cena a partir do que acontece na tela:
 * - transição (troca de modo, capítulo, card): whoosh
 * - elementos entrando: pop (mascote, objeto, ilustração, barras), clique (texto, balão),
 *   papel + marca-texto (card), impacto (capítulo), sino (número grande)
 * - elementos saindo: pop-saida (texto/balão) e whoosh-saida (mascote saindo de cena)
 * Frames são relativos ao início da cena.
 */
export function sonsDaCena(cena: CenaTemporizada, anterior: CenaTemporizada | undefined, proxima: CenaTemporizada | undefined): SomAgendado[] {
  if (cena.sons === 'nenhum') return [];
  const s: SomAgendado[] = [];
  const add = (som: Som, frame: number, volume = 1) => {
    if (frame >= 0 && frame < cena.duracaoFrames) s.push({som, frame, volume});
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
  } else if (trocouModo) {
    add('whoosh', 0, 0.7);
  }

  // Elementos entrando
  switch (v.tipo) {
    case 'personagem':
      if (anterior?.visual.tipo !== 'personagem') add('pop', 2, 0.7);
      if (v.objeto) add('pop', 9, 0.8);
      if (v.fala) add('clique', 10, 0.8);
      break;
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
  if (cena.texto_tela) add('clique', 6, 0.7);

  // Elementos saindo (antes do corte)
  if (cena.texto_tela || (v.tipo === 'personagem' && v.fala)) add('pop-saida', fim - FRAMES_SAIDA, 0.6);
  if (v.tipo === 'personagem' && proxima && proxima.visual.tipo !== 'personagem') add('whoosh-saida', fim - FRAMES_SAIDA, 0.6);

  return s;
}

/** Volume final de um som (volume geral do roteiro × peso do som). */
export const volumeSom = (roteiro: Roteiro, peso: number) => Math.min(1, (roteiro.sons?.volume ?? 0.4) * peso);
export const sonsAtivos = (roteiro: Roteiro) => roteiro.sons?.ativo !== false;
