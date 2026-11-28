import type {Asset, Visual} from './schema/roteiro';

/** Todos os assets de um visual, onde quer que estejam (asset, objeto, imagem, fundo.asset…). */
export function assetsDoVisual(visual: Visual | Record<string, unknown>): Asset[] {
  const achados: Asset[] = [];
  const visitar = (v: unknown) => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach(visitar);
    const o = v as Record<string, unknown>;
    if (typeof o.id === 'string' && typeof o.fonte === 'string') {
      achados.push(o as unknown as Asset);
      return;
    }
    Object.values(o).forEach(visitar);
  };
  visitar(visual);
  return achados;
}

/** O asset deve ser um vídeo? (cena de vídeo, ou marcado como vídeo, ex.: fundo do card) */
export const ehVideo = (asset: Asset, tipoVisual: string) => asset.midia === 'video' || (tipoVisual === 'video' && asset.midia !== 'imagem');
