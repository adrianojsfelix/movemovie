#!/usr/bin/env node
// Confere se o projeto está saudável antes de publicar mudanças:
// sintaxe de todos os .mjs (servidor, núcleo, scripts) + tipos do TypeScript (vídeo e interface).
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {RAIZ} from '../nucleo/comum.mjs';

let falhas = 0;
for (const pasta of ['servidor', 'nucleo', 'scripts']) {
  for (const f of fs.readdirSync(path.join(RAIZ, pasta)).filter((f) => f.endsWith('.mjs'))) {
    try {
      execFileSync(process.execPath, ['--check', path.join(RAIZ, pasta, f)], {stdio: 'pipe'});
    } catch (e) {
      falhas++;
      console.error(`✘ ${pasta}/${f}\n${e.stderr}`);
    }
  }
}
for (const args of [['--noEmit'], ['--noEmit', '-p', 'web/tsconfig.json']]) {
  try {
    execFileSync(process.execPath, [path.join(RAIZ, 'node_modules/typescript/bin/tsc'), ...args], {cwd: RAIZ, stdio: 'pipe'});
  } catch (e) {
    falhas++;
    console.error(`✘ tsc ${args.join(' ')}\n${e.stdout}`);
  }
}
console.log(falhas ? `✘ ${falhas} problema(s)` : '✔ Tudo certo: sintaxe e tipos.');
process.exit(falhas ? 1 : 0);
