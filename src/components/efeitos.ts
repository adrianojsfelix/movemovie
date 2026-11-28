import type {Efeitos} from '../schema/roteiro';

/** Converte os efeitos do roteiro em filtro CSS (desfoque, preto e branco, escurecer). */
export function filtroCss(e?: Efeitos): string | undefined {
  if (!e) return undefined;
  const partes: string[] = [];
  if (e.desfoque) partes.push(`blur(${e.desfoque}px)`);
  if (e.pb) partes.push('grayscale(1)');
  if (e.escurecer) partes.push(`brightness(${1 - e.escurecer})`);
  return partes.length ? partes.join(' ') : undefined;
}

/** Com desfoque, a borda da imagem fica transparente: amplia um pouco para esconder. */
export const escalaDesfoque = (e?: Efeitos) => (e?.desfoque ? 1 + Math.min(0.15, e.desfoque / 200) : 1);

/** Padrão para o fundo do card de manchete: o card precisa continuar legível. */
export const EFEITOS_FUNDO_CARD: Efeitos = {desfoque: 8, pb: true, escurecer: 0.45};
