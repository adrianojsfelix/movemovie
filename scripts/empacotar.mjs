#!/usr/bin/env node
/**
 * Prepara o app desktop: compila a interface (Vite → out/web) e empacota o servidor num
 * único arquivo (esbuild → dist-servidor/app.mjs), sem depender de TypeScript em tempo de execução.
 */
import path from 'node:path';
import {build as viteBuild} from 'vite';
import {build} from 'esbuild';
import {RAIZ} from '../nucleo/comum.mjs';

console.log('▶ Compilando a interface…');
await viteBuild({configFile: path.join(RAIZ, 'web/vite.config.ts'), logLevel: 'warn'});
console.log('▶ Empacotando o servidor…');
await build({
  entryPoints: [path.join(RAIZ, 'servidor/app.mjs')],
  outfile: path.join(RAIZ, 'dist-servidor/app.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  logLevel: 'warning',
});
console.log('✔ Pronto: out/web e dist-servidor/app.mjs');
