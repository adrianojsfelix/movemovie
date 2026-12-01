import type {CenaTemporizada} from './tempo';

const DUCK = 0.3; // volume relativo enquanto você fala
const ATAQUE = 0.12; // s para abaixar
const SOLTURA = 0.6; // s para voltar
const FADE_IN = 1.5;
const FADE_OUT = 2.5;

/**
 * Curva de volume da música, frame a frame: fade de entrada/saída e "ducking" (abaixa enquanto
 * a narração fala, usando o tempo de cada palavra; antes de sincronizar, usa a estimativa).
 */
export function curvaMusica(cenas: CenaTemporizada[], totalFrames: number, fps: number, volume: number, ducking: boolean): number[] {
  const falando = new Uint8Array(totalFrames);
  if (ducking) {
    for (const c of cenas) {
      for (const p of c.palavrasRel) {
        const a = Math.max(0, Math.floor(c.inicioFrame + p.inicio * fps));
        const b = Math.min(totalFrames, Math.ceil(c.inicioFrame + (p.fim + 0.15) * fps));
        for (let f = a; f < b; f++) falando[f] = 1;
      }
    }
  }
  const curva = new Array<number>(totalFrames);
  let atual = 1;
  const passoAtaque = 1 / (ATAQUE * fps);
  const passoSoltura = 1 / (SOLTURA * fps);
  for (let f = 0; f < totalFrames; f++) {
    const alvo = falando[f] ? DUCK : 1;
    atual = alvo < atual ? Math.max(alvo, atual - passoAtaque) : Math.min(alvo, atual + passoSoltura);
    const t = f / fps;
    const fade = Math.min(1, t / FADE_IN, (totalFrames / fps - t) / FADE_OUT);
    curva[f] = Math.max(0, volume * atual * fade);
  }
  return curva;
}
