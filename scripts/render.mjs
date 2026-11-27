#!/usr/bin/env node
// Uso: npm run render -- <projeto> [--saida out/video.mp4] [--qualidade rascunho]
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {RAIZ, PROJETOS, argumentos, navegador} from './_comum.mjs';

const args = argumentos();
const projeto = args._[0] ?? 'exemplo';
const saida = args.saida ?? path.join(RAIZ, 'out', `${projeto}.mp4`);
const rascunho = args.qualidade === 'rascunho';

console.log(`▶ Empacotando projeto "${projeto}"…`);
const serveUrl = await bundle({entryPoint: path.join(RAIZ, 'src/index.ts'), publicDir: PROJETOS});
const opcoes = {serveUrl, id: 'Video', inputProps: {projeto}, browserExecutable: navegador()};
const composition = await selectComposition(opcoes);
console.log(`▶ ${composition.durationInFrames} frames (${(composition.durationInFrames / composition.fps).toFixed(1)} s)`);

let ultimo = -1;
await renderMedia({
  ...opcoes,
  composition,
  codec: 'h264',
  outputLocation: saida,
  scale: rascunho ? 0.5 : 1,
  crf: rascunho ? 28 : 18,
  onProgress: ({progress}) => {
    const p = Math.floor(progress * 20);
    if (p !== ultimo) {
      ultimo = p;
      process.stdout.write(`\r▶ Renderizando ${'█'.repeat(p)}${'░'.repeat(20 - p)} ${Math.round(progress * 100)}%`);
    }
  },
});
console.log(`\n✔ Vídeo salvo em ${path.relative(process.cwd(), saida)}`);
