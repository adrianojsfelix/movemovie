import type {Cena, Palavra, Roteiro} from './schema/roteiro';

/** Velocidade média de narração em PT-BR (palavras/segundo), usada antes de existir gravação. */
const PALAVRAS_POR_SEGUNDO = 2.6;
const MIN_SEGUNDOS = 2.2;
const RESPIRO = 0.35;

export type CenaTemporizada = Cena & {
  inicioFrame: number;
  duracaoFrames: number;
  /** Palavras com tempo RELATIVO ao início da cena (segundos). */
  palavrasRel: Palavra[];
};

const tokens = (texto: string) => texto.split(/\s+/).filter(Boolean);

export function estimarDuracao(cena: Cena): number {
  return Math.max(MIN_SEGUNDOS, tokens(cena.narracao).length / PALAVRAS_POR_SEGUNDO + RESPIRO);
}

/**
 * Calcula quando cada cena começa e quanto dura.
 * - Com sincronização (cena.tempo vindo da sua voz): segue a narração real.
 * - Sem sincronização: estima pelo número de palavras (bom para pré-visualizar o roteiro).
 */
export function temporizar(roteiro: Roteiro, fps: number): {cenas: CenaTemporizada[]; totalFrames: number} {
  let cursor = 0; // segundos
  const cenas = roteiro.cenas.map((cena, i) => {
    let inicio: number;
    let fim: number;
    if (cena.tempo) {
      inicio = cena.tempo.inicio;
      const proxima = roteiro.cenas[i + 1]?.tempo?.inicio;
      // A cena dura até a próxima começar, para não haver buracos entre cortes.
      fim = proxima ?? cena.tempo.fim + RESPIRO;
    } else {
      inicio = cursor;
      fim = inicio + (cena.duracao ?? estimarDuracao(cena));
    }
    cursor = fim;

    const palavrasRel: Palavra[] = cena.palavras
      ? cena.palavras.map((p) => ({...p, inicio: p.inicio - inicio, fim: p.fim - inicio}))
      : distribuirPalavras(cena.narracao, fim - inicio - RESPIRO);

    const inicioFrame = Math.round(inicio * fps);
    const duracaoFrames = Math.max(1, Math.round(fim * fps) - inicioFrame);
    return {...cena, inicioFrame, duracaoFrames, palavrasRel};
  });
  const ultima = cenas[cenas.length - 1];
  return {cenas, totalFrames: ultima.inicioFrame + ultima.duracaoFrames};
}

/** Sem transcrição: espalha as palavras uniformemente (proporcional ao tamanho de cada uma). */
function distribuirPalavras(texto: string, duracao: number): Palavra[] {
  const ts = tokens(texto);
  const pesos = ts.map((t) => t.length + 2);
  const total = pesos.reduce((a, b) => a + b, 0);
  let t = 0;
  return ts.map((texto, i) => {
    const d = (pesos[i] / total) * duracao;
    const p = {texto, inicio: t, fim: t + d};
    t += d;
    return p;
  });
}
