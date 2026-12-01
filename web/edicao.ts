import type {Asset, Cena, Roteiro, Visual} from '../src/schema/roteiro';
import type {CenaTemporizada} from '../src/tempo';
import {duplicarCena} from './modelos';

/** Move a cena da posição `de` para a posição `para`. */
export function reordenar(r: Roteiro, de: number, para: number): Roteiro {
  const cenas = [...r.cenas];
  const [c] = cenas.splice(de, 1);
  cenas.splice(para, 0, c);
  return {...r, cenas};
}

/**
 * Move o corte entre a cena `i-1` e a cena `i` (roteiro sincronizado): a anterior termina e a
 * seguinte começa em `t` segundos. Respeita um mínimo de 0,4 s para cada uma.
 */
export function moverCorte(r: Roteiro, i: number, t: number): Roteiro {
  const ant = r.cenas[i - 1];
  const prox = r.cenas[i];
  if (!ant?.tempo || !prox?.tempo) return r;
  const depois = r.cenas[i + 1]?.tempo?.inicio ?? prox.tempo.fim;
  const novo = Math.round(Math.min(Math.max(t, ant.tempo.inicio + 0.4), depois - 0.4) * 100) / 100;
  const cenas = r.cenas.map((c, k) => {
    if (k === i - 1) return {...c, tempo: {...c.tempo!, fim: novo}};
    if (k === i) return {...c, tempo: {...c.tempo!, inicio: novo}};
    return c;
  });
  return {...r, cenas};
}

/**
 * Divide a cena que está sob a agulha, no ponto da narração mais próximo.
 * Retorna null se o ponto cair no começo ou no fim (nada a dividir).
 */
export function dividirNoQuadro(r: Roteiro, cenasT: CenaTemporizada[], frame: number, fps = 30): {roteiro: Roteiro; novaId: string} | null {
  const idx = cenasT.findIndex((c) => frame >= c.inicioFrame && frame < c.inicioFrame + c.duracaoFrames);
  if (idx < 0) return null;
  const ct = cenasT[idx];
  const tRel = (frame - ct.inicioFrame) / fps;
  // Palavras antes do ponto ficam na primeira parte
  const corteEm = ct.palavrasRel.findIndex((p) => p.inicio >= tRel);
  if (corteEm <= 0 || corteEm >= ct.palavrasRel.length) return null;
  const palavras = ct.narracao.split(/\s+/).filter(Boolean);
  const k = Math.min(corteEm, palavras.length - 1);
  const original = r.cenas[idx];
  const primeira: Cena = {...original, narracao: palavras.slice(0, k).join(' ')};
  const segunda: Cena = {...duplicarCena(r, original), narracao: palavras.slice(k).join(' ')};
  if (original.tempo) {
    const tAbs = original.tempo.inicio + tRel;
    const pal = original.palavras ?? [];
    primeira.tempo = {inicio: original.tempo.inicio, fim: tAbs};
    primeira.palavras = pal.filter((p) => p.inicio < tAbs);
    segunda.tempo = {inicio: tAbs, fim: original.tempo.fim};
    segunda.palavras = pal.filter((p) => p.inicio >= tAbs);
  } else if (original.duracao) {
    primeira.duracao = Math.max(0.5, Math.round(tRel * 10) / 10);
    segunda.duracao = Math.max(0.5, Math.round((original.duracao - tRel) * 10) / 10);
  }
  const cenas = [...r.cenas];
  cenas.splice(idx, 1, primeira, segunda);
  return {roteiro: {...r, cenas}, novaId: segunda.id};
}

/**
 * Usa um arquivo da biblioteca na cena: troca a imagem/vídeo principal, ou põe como
 * ilustração do lettering, ou como fundo do card. Cenas sem mídia viram cena de imagem/vídeo.
 */
export function usarMidiaNaCena(c: Cena, arquivo: string): Cena {
  const video = /\.(mp4|webm|mov)$/i.test(arquivo);
  const asset = (id: string): Asset => ({id, fonte: 'arquivo', arquivo, midia: video ? 'video' : 'imagem'});
  const v = c.visual;
  let visual: Visual;
  if (v.tipo === 'imagem' || v.tipo === 'video') {
    visual = video
      ? {tipo: 'video', asset: asset(v.asset.id), efeitos: v.efeitos}
      : {tipo: 'imagem', asset: asset(v.asset.id), movimento: v.tipo === 'imagem' ? v.movimento : 'zoom_in', efeitos: v.efeitos};
  } else if (v.tipo === 'lettering') {
    visual = {...v, objeto: asset(v.objeto?.id ?? `${c.id}-objeto`)};
  } else if (v.tipo === 'card_manchete') {
    visual = {...v, fundo: {asset: asset(v.fundo?.asset.id ?? `${c.id}-fundo`), efeitos: v.fundo?.efeitos}};
  } else {
    visual = video ? {tipo: 'video', asset: asset(`${c.id}-video`)} : {tipo: 'imagem', asset: asset(`${c.id}-img`), movimento: 'zoom_in'};
  }
  return {...c, visual};
}
