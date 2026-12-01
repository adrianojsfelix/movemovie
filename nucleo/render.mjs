/** Render do vídeo final (MP4) e de quadros do storyboard, com o Remotion. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {RAIZ, PROJETOS, navegador} from './comum.mjs';

export const SAIDA = process.env.ENGRENAGEM_SAIDA || path.join(RAIZ, 'out');

const pacotes = new Map();
/**
 * Empacota o projeto Remotion (reaproveitado entre renders).
 * Dentro do servidor da plataforma, os arquivos dos projetos são lidos por HTTP
 * (ENGRENAGEM_URL_ARQUIVOS) e a pasta pública fica vazia: nada é copiado e o render
 * sempre enxerga a versão mais recente de cada arquivo.
 */
async function empacotar(publicDir) {
  if (!pacotes.has(publicDir)) {
    pacotes.set(
      publicDir,
      bundle({entryPoint: path.join(RAIZ, 'src/index.ts'), publicDir}).catch((e) => {
        pacotes.delete(publicDir);
        throw e;
      }),
    );
  }
  return pacotes.get(publicDir);
}

async function preparar(projeto) {
  const baseArquivos = process.env.ENGRENAGEM_URL_ARQUIVOS;
  let publicDir = PROJETOS;
  if (baseArquivos) {
    publicDir = path.join(os.tmpdir(), 'engrenagem-public-vazio');
    fs.mkdirSync(publicDir, {recursive: true});
  }
  const serveUrl = await empacotar(publicDir);
  const inputProps = baseArquivos ? {projeto, baseArquivos} : {projeto};
  const opcoes = {serveUrl, id: 'Video', inputProps, browserExecutable: navegador()};
  const composition = await selectComposition(opcoes);
  return {opcoes, composition};
}

/**
 * @param {string} projeto
 * @param {{qualidade?: 'final'|'rascunho', saida?: string, onProgress?: (p: number) => void}} o
 */
export async function renderizar(projeto, {qualidade = 'final', saida, onProgress = () => {}} = {}) {
  const rascunho = qualidade === 'rascunho';
  saida ??= path.join(SAIDA, rascunho ? `${projeto}-rascunho.mp4` : `${projeto}.mp4`);
  fs.mkdirSync(path.dirname(saida), {recursive: true});
  const {opcoes, composition} = await preparar(projeto);
  await renderMedia({
    ...opcoes,
    composition,
    codec: 'h264',
    outputLocation: saida,
    scale: rascunho ? 0.5 : 1,
    crf: rascunho ? 28 : 18,
    onProgress: ({progress}) => onProgress(progress),
  });
  return {saida, frames: composition.durationInFrames, fps: composition.fps};
}

/** Exporta um quadro do vídeo em PNG na resolução cheia (ex.: para a thumbnail). */
export async function exportarQuadro(projeto, frame) {
  const {opcoes, composition} = await preparar(projeto);
  const f = Math.max(0, Math.min(composition.durationInFrames - 1, Math.round(frame)));
  fs.mkdirSync(SAIDA, {recursive: true});
  const arq = path.join(SAIDA, `${projeto}-quadro-${f}.png`);
  await renderStill({...opcoes, composition, frame: f, output: arq});
  return arq;
}

/** Uma imagem por cena (meio da cena) para revisar o storyboard. */
export async function storyboard(projeto, {onCena = () => {}} = {}) {
  const {opcoes, composition} = await preparar(projeto);
  const {temporizar} = await import('../src/tempo.ts');
  const {cenas} = temporizar(composition.props.roteiro, composition.fps);
  const pasta = path.join(SAIDA, `${projeto}-storyboard`);
  fs.mkdirSync(pasta, {recursive: true});
  for (const cena of cenas) {
    const frame = cena.inicioFrame + Math.min(cena.duracaoFrames - 1, Math.round(composition.fps * 1.6));
    const arq = path.join(pasta, `${cena.id}.png`);
    await renderStill({...opcoes, composition, frame, output: arq, scale: 0.5});
    onCena(cena, arq);
  }
  return pasta;
}
