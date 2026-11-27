#!/usr/bin/env node
// Gera uma imagem por cena (no meio de cada cena) para revisar o storyboard rapidamente.
// Uso: npm run still -- <projeto>
import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import {RAIZ, PROJETOS, argumentos, navegador} from './_comum.mjs';

const args = argumentos();
const projeto = args._[0] ?? 'exemplo';
const pasta = path.join(RAIZ, 'out', `${projeto}-storyboard`);
fs.mkdirSync(pasta, {recursive: true});

const serveUrl = await bundle({entryPoint: path.join(RAIZ, 'src/index.ts'), publicDir: PROJETOS});
const opcoes = {serveUrl, id: 'Video', inputProps: {projeto}, browserExecutable: navegador()};
const composition = await selectComposition(opcoes);
const {temporizar} = await import('../src/tempo.ts');
const {cenas} = temporizar(composition.props.roteiro, composition.fps);

for (const cena of cenas) {
  const frame = cena.inicioFrame + Math.min(cena.duracaoFrames - 1, Math.round(composition.fps * 1.6));
  const arq = path.join(pasta, `${cena.id}.png`);
  await renderStill({...opcoes, composition, frame, output: arq, scale: 0.5});
  console.log(`✔ ${cena.id} (${cena.visual.tipo}, ${cena.modo}) → ${path.relative(process.cwd(), arq)}`);
}
