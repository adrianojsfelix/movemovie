#!/usr/bin/env node
// Uso: npm run render -- <projeto> [--saida out/video.mp4] [--qualidade rascunho]
import path from 'node:path';
import {argumentos} from '../nucleo/comum.mjs';
import {renderizar} from '../nucleo/render.mjs';

const args = argumentos();
const projeto = args._[0] ?? 'exemplo';
let ultimo = -1;
console.log(`▶ Renderizando "${projeto}"…`);
const {saida, frames, fps} = await renderizar(projeto, {
  qualidade: args.qualidade === 'rascunho' ? 'rascunho' : 'final',
  saida: args.saida ? path.resolve(args.saida) : undefined,
  onProgress: (p) => {
    const n = Math.floor(p * 20);
    if (n !== ultimo) {
      ultimo = n;
      process.stdout.write(`\r▶ ${'█'.repeat(n)}${'░'.repeat(20 - n)} ${Math.round(p * 100)}%`);
    }
  },
});
console.log(`\n✔ ${(frames / fps).toFixed(1)} s salvos em ${path.relative(process.cwd(), saida)}`);
