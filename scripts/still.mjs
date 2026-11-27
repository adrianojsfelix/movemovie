#!/usr/bin/env node
// Gera uma imagem por cena (no meio de cada cena) para revisar o storyboard rapidamente.
// Uso: npm run still -- <projeto>
import path from 'node:path';
import {argumentos} from '../nucleo/comum.mjs';
import {storyboard} from '../nucleo/render.mjs';

const projeto = argumentos()._[0] ?? 'exemplo';
await storyboard(projeto, {
  onCena: (cena, arq) => console.log(`✔ ${cena.id} (${cena.visual.tipo}, ${cena.modo}) → ${path.relative(process.cwd(), arq)}`),
});
